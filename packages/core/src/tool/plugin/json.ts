export * as JsonTool from "./json.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "json"

export const Input = Schema.Struct({
  action: Schema.Literals(["query", "validate", "format"]).annotate({
    description: "query: read a value by JSON Pointer; validate: report if it parses; format: pretty-print or minify.",
  }),
  text: Schema.String.annotate({ description: "The JSON document as a string." }),
  pointer: Schema.optional(Schema.String).annotate({
    description: "JSON Pointer for query, e.g. /items/0/name or /config/timeout. Empty means the whole document.",
  }),
  pretty: Schema.optional(Schema.Boolean).annotate({
    description: "format only: pretty-print (default true) or minify when false.",
  }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Unknown),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const resolvePointer = (doc: unknown, pointer: string): unknown => {
  if (pointer === "" || pointer === "/") return pointer === "" ? doc : (doc as Record<string, unknown>)?.[""]
  const tokens = pointer.split("/").slice(1).map((token) => token.replace(/~1/g, "/").replace(/~0/g, "~"))
  let current: unknown = doc
  for (const token of tokens) {
    if (Array.isArray(current)) {
      const index = Number(token)
      if (!Number.isInteger(index) || index < 0 || index >= current.length)
        throw new Error(`index out of range: ${token}`)
      current = current[index]
    } else if (current !== null && typeof current === "object") {
      if (!(token in (current as Record<string, unknown>))) throw new Error(`key not found: ${token}`)
      current = (current as Record<string, unknown>)[token]
    } else throw new Error(`cannot descend into ${typeof current} at ${token}`)
  }
  return current
}

const run = (input: typeof Input.Type): Output => {
  let doc: unknown
  try {
    doc = JSON.parse(input.text)
  } catch (error) {
    return { ok: false, error: `invalid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (input.action === "validate") return { ok: true, value: true }
  if (input.action === "format") {
    const pretty = input.pretty ?? true
    return { ok: true, text: JSON.stringify(doc, null, pretty ? 2 : 0) }
  }
  try {
    const value = resolvePointer(doc, input.pointer ?? "")
    return { ok: true, value }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.json",
  effect: Effect.fn("JsonTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Inspect or transform a JSON document without shelling out: query a value by JSON Pointer, validate that it parses, or format (pretty/minify). Returns the parsed value or the formatted text.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run json", error })),
                Effect.map(() => {
                  const result = run(input)
                  const content = result.ok
                    ? result.text !== undefined
                      ? result.text
                      : JSON.stringify(result.value)
                    : `JSON error: ${result.error}`
                  return { output: result, content, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}