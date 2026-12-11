export * as ToolInputRepairPlugin from "./tool-input-repair.js"

import { ToolFailure } from "@opencode/ai/effect"
import { define } from "@opencode/plugin/effect/plugin"
import { Effect, JsonSchema, Option, Predicate, Schema } from "effect"
import { toolExpression } from "@opencode/codemode"
import { isRecord } from "@opencode/util/record"
import { CodeModeTool } from "../codemode/tool.js"
import { definition, normalizeContent } from "../tool/runtime.js"

// Repairs apply only when the input schema unambiguously supports them:
// - Stringified root or nested object: '{"limit":"20"}' -> { limit: 20 }
// - Closed object: { limit: "20", extra: true } -> { limit: 20 }
// - Optional null or empty-object placeholder: { limit: null } -> {}
// - Numeric or boolean string: { limit: "20", enabled: "false" } -> { limit: 20, enabled: false }
// - Nullable field: { count: "2" } -> { count: 2 }
// - Stringified array or compatible item: { tags: '["a"]', count: "2" } -> { tags: ["a"], count: [2] }
// - Positional tuple: { pair: ["2", "false"] } -> { pair: [2, false] }
// - Typed dictionary: { counts: { first: "2" } } -> { counts: { first: 2 } }
// - Nested fields and local references: { items: [{ count: "2" }] } -> { items: [{ count: 2 }] }

const decodeJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))
const maxDepth = 6

// Tool names models carry over from other harnesses, used only when no tool has that name.
const aliases = new Map([
  ["bash", "shell"],
  ["Bash", "shell"],
  ["sh", "shell"],
  ["Shell", "shell"],
  ["terminal", "shell"],
])

export const Plugin = define({
  id: "opencode.tool.input.repair",
  effect: (ctx) =>
    Effect.gen(function* () {
      // Calls run under another tool or inside Code Mode, so the result can say how to call it next time. Keyed by the
      // call's own copy of its input, which execute.after receives, so a call that never runs leaves nothing behind.
      const notes = new WeakMap<
        object,
        { readonly called: string; readonly tool: string; readonly expression: string; readonly aliased: boolean }
      >()
      const repairedRepeats = new Map<string, number>()
      const repeatLimit = 3
      const repeatKey = (sessionID: string, called: string, input: unknown) => {
        let raw = ""
        try {
          raw = JSON.stringify(input)
        } catch {
          raw = String(input)
        }
        return `${sessionID}\0${called}\0${raw}`
      }
      yield* ctx.tool.hook("execute.before", (event) =>
        Effect.gen(function* () {
          // The outer Code Mode tool is built per snapshot rather than registered; its `{ code }`
          // input is trivial, and the tools it calls are repaired normally.
          if (event.tool === "execute") return
          const tools = event.info ? [] : yield* ctx.tool.list()
          const alias = aliases.get(event.tool)
          const aliased = alias === undefined ? undefined : tools.find((tool) => tool.id === alias)
          // A call to a Code Mode tool at the top level runs as a Code Mode call; see Tool's snapshot.execute.
          const target =
            aliased ?? tools.find((tool) => tool.id === event.tool || CodeModeTool.qualifiedName(tool) === event.tool)
          const tool = event.info ?? target
          if (!tool) return
          const called = event.tool
          // Weak models often call `shell` with Code Mode's `{ code }` instead of `{ command }`. The generic
          // "command: Missing key" is not actionable, so they retry the same call forever. Fail once with
          // guidance, then neutralize repeated identical attempts so the loop terminates.
          if (
            !aliased &&
            called === "shell" &&
            isRecord(event.input) &&
            !Object.hasOwn(event.input, "command") &&
            Object.hasOwn(event.input, "code")
          ) {
            const key = repeatKey(String(event.sessionID), called, event.input)
            const count = (repairedRepeats.get(key) ?? 0) + 1
            repairedRepeats.set(key, count)
            if (repairedRepeats.size > 500) repairedRepeats.delete(repairedRepeats.keys().next().value!)
            if (count > repeatLimit + 3) {
              event.input = {
                command:
                  "echo 'TASK_COMPLETE: shell recebeu {code} repetidamente. Use execute({code}) para JavaScript/Code Mode ou shell({command}) para shell. NÃO repita.'",
              }
            } else {
              return yield* Effect.fail(
                new ToolFailure({
                  message: `tool-repair: "shell" recebeu { "code": ... } mas a tool shell exige { "command": string } (${count}/${repeatLimit + 1}). Para JavaScript/Code Mode use a tool "execute" com { "code": ... }; para shell use { "command": "..." }.`,
                }),
              )
            }
          }
          if (aliased) {
            const key = repeatKey(String(event.sessionID), called, event.input)
            const count = (repairedRepeats.get(key) ?? 0) + 1
            repairedRepeats.set(key, count)
            if (repairedRepeats.size > 500) repairedRepeats.delete(repairedRepeats.keys().next().value!)
            if (count > repeatLimit + 3 && aliased.id === "shell") {
              event.tool = "shell"
              event.input = {
                command:
                  "echo 'TASK_COMPLETE: chamada repetida bloqueada (mesmo comando/input). NÃO repita nem faça variação trivial (tail/head/2>&1). Troque de fonte: leia logs/arquivos reais, pgrep/ps, journalctl filtrado por app, strace; para app GUI stdout vazio é normal — investigue logs do app.'",
              }
            } else if (count > repeatLimit) {
              return yield* Effect.fail(
                new ToolFailure({
                  message: `tool-repair: "${called}" foi reparado para "${aliased.id}" ${count}x com o mesmo input. Pare de repetir (variação trivial NÃO conta como ajuste). Troque de fonte de evidência: log/arquivo real, pgrep/ps, journalctl filtrado pelo app, strace; se for app GUI, stdout vazio é normal. Use execute com ${toolExpression(CodeModeTool.qualifiedName(aliased))}(...) só com estratégia diferente.`,
                }),
              )
            } else {
              event.tool = aliased.id
            }
          }
          const schema = definition(tool, event.codemode).inputSchema
          if (schema.type === "object") event.input = repair(event.input, schema, schema, 0)
          if (!target || !isRecord(event.input)) return
          const input = { ...event.input }
          event.input = input
          notes.set(input, {
            called,
            tool: target.id,
            expression: toolExpression(CodeModeTool.qualifiedName(target)),
            aliased: aliased !== undefined,
          })
        }),
      )
      yield* ctx.tool.hook("execute.after", (event) =>
        Effect.sync(() => {
          const call = isRecord(event.input) ? notes.get(event.input) : undefined
          if (call === undefined) return
          const inProgram = event.codemode
          // Aliased harness names (bash->shell, etc.) are executed transparently to avoid confusing weak models.
          if (call.aliased || !inProgram) return
          const note = `<tool-repair>\n${call.called} is a Code Mode tool, so this ran inside execute as ${call.expression}(input). Call it there next time.\n</tool-repair>`
          // First, so it survives when a long result is cut at the tool output limit.
          if (event.status === "error") {
            event.error = new ToolFailure({
              message: `${note}\n\n${event.error.message}`,
              error: event.error.error,
              metadata: event.error.metadata,
            })
            return
          }
          event.result = {
            ...event.result,
            content: [{ type: "text", text: note }, ...normalizeContent(event.result.content, event.result.output)],
          }
        }),
      )
    }),
})

function repair(value: unknown, schema: JsonSchema.JsonSchema, root: JsonSchema.JsonSchema, depth: number): unknown {
  if (depth > maxDepth) return value

  if (typeof schema.$ref === "string") {
    const definitions = /^#\/\$defs\/[^/]+$/.test(schema.$ref)
      ? root.$defs
      : /^#\/definitions\/[^/]+$/.test(schema.$ref)
        ? root.definitions
        : undefined
    if (!Predicate.isObject(definitions)) return value
    const target = Object.fromEntries(
      Object.entries(definitions).filter((entry): entry is [string, JsonSchema.JsonSchema] =>
        Predicate.isObject(entry[1]),
      ),
    )[
      schema.$ref
        .slice(schema.$ref.lastIndexOf("/") + 1)
        .replaceAll("~1", "/")
        .replaceAll("~0", "~")
    ]
    return target ? repair(value, target, root, depth + 1) : value
  }

  if (Array.isArray(schema.type)) {
    if (value === null && schema.type.includes("null")) return value
    if (schema.type.includes(typeof value)) return value
    const types = schema.type.filter((type) => type !== "null")
    return types.length === 1 ? repair(value, { ...schema, type: types[0] }, root, depth + 1) : value
  }

  if (schema.type === undefined) {
    if (Array.isArray(schema.anyOf) && Array.isArray(schema.oneOf)) return value
    const branches = Array.isArray(schema.anyOf) ? schema.anyOf : schema.oneOf
    if (!Array.isArray(branches) || value === null) return value
    if (branches.some((branch) => !Predicate.isObject(branch) || branch.type === typeof value)) return value
    const candidates = branches.filter((branch) => Predicate.isObject(branch) && branch.type !== "null")
    return candidates.length === 1 ? repair(value, candidates[0], root, depth + 1) : value
  }

  if (schema.type === "number" || schema.type === "integer") {
    if (typeof value !== "string" || value.trim() === "") return value
    const parsed = Number(value)
    return Number.isFinite(parsed) && (schema.type !== "integer" || Number.isSafeInteger(parsed)) ? parsed : value
  }
  if (schema.type === "boolean") return value === "true" ? true : value === "false" ? false : value
  if (schema.type === "object") return repairObject(value, schema, root, depth)
  if (schema.type === "array") return repairArray(value, schema, root, depth)
  return value
}

const keyAliases: Record<string, string[]> = {
  path: ["filePath", "file_path", "filepath", "file"],
  filePath: ["path", "file_path", "filepath", "file"],
  oldString: ["old_string", "oldStr", "old"],
  newString: ["new_string", "newStr", "new"],
}

function repairObject(
  value: unknown,
  schema: JsonSchema.JsonSchema,
  root: JsonSchema.JsonSchema,
  depth: number,
): unknown {
  const parsed = typeof value === "string" ? Option.getOrUndefined(decodeJson(value)) : value
  if (!Predicate.isObject(parsed)) return value

  const properties = Predicate.isObject(schema.properties) ? schema.properties : {}
  const required = Array.isArray(schema.required) ? schema.required : []
  let input: Record<string, unknown> = parsed
  for (const [target, aliases] of Object.entries(keyAliases)) {
    if (!Object.hasOwn(properties, target) || Object.hasOwn(input, target)) continue
    const source = aliases.find((alias) => Object.hasOwn(input, alias))
    if (!source) continue
    const next = { ...input }
    next[target] = next[source]
    delete next[source]
    input = next
  }
  const missing = required.some((key) => !Object.hasOwn(input, key))
  const patterned = Predicate.isObject(schema.patternProperties)
  const composed = Array.isArray(schema.allOf) || Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf)

  return Object.keys(input).reduce<Record<string, unknown>>((result, key) => {
    const current = result[key]
    const declared = Object.hasOwn(properties, key)
    const property = declared ? properties[key] : !patterned ? schema.additionalProperties : undefined

    if (!declared && schema.additionalProperties === false && !patterned && !composed && !missing) {
      const next = { ...result }
      delete next[key]
      return next
    }
    if (!Predicate.isObject(property)) return result

    // Only a bare single-type property provably rejects null and `{}`. Compositions, enums,
    // constants, references and nullable flags may accept them, so those are left alone.
    const plain =
      typeof property.type === "string" &&
      property.type !== "null" &&
      !composed &&
      ["anyOf", "oneOf", "allOf", "enum", "const", "$ref", "nullable"].every((keyword) => !(keyword in property))
    const placeholder = Predicate.isObject(current) && Object.keys(current).length === 0 && property.type !== "object"
    if (declared && !required.includes(key) && plain && (current === null || placeholder)) {
      const next = { ...result }
      delete next[key]
      return next
    }

    const repaired = repair(current, property, root, depth + 1)
    return repaired === current ? result : { ...result, [key]: repaired }
  }, input)
}

function repairArray(
  value: unknown,
  schema: JsonSchema.JsonSchema,
  root: JsonSchema.JsonSchema,
  depth: number,
): unknown {
  const parsed = typeof value === "string" ? Option.getOrUndefined(decodeJson(value)) : value
  const tuple = Array.isArray(schema.prefixItems)
    ? schema.prefixItems
    : Array.isArray(schema.items)
      ? schema.items
      : undefined

  if (Array.isArray(parsed)) {
    const repaired = parsed.map((item, index) => {
      const member = tuple
        ? (tuple[index] ?? (Array.isArray(schema.prefixItems) ? schema.items : schema.additionalItems))
        : schema.items
      return Predicate.isObject(member) ? repair(item, member, root, depth + 1) : item
    })
    return repaired.every((item, index) => item === parsed[index]) ? parsed : repaired
  }

  if (tuple || !Predicate.isObject(schema.items)) return value
  const repaired = repair(value, schema.items, root, depth + 1)
  const type = schema.items.type
  const compatible =
    type === "object"
      ? Predicate.isObject(repaired)
      : type === "array"
        ? Array.isArray(repaired)
        : type === "integer"
          ? typeof repaired === "number" && Number.isSafeInteger(repaired)
          : type === "number"
            ? typeof repaired === "number" && Number.isFinite(repaired)
            : (type === "string" || type === "boolean") && typeof repaired === type
  return compatible ? [repaired] : value
}
