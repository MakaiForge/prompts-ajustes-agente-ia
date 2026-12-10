export * as JsonlTool from "./jsonl.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "jsonl"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "stringify", "filter"]).annotate({ description: "parse: JSONL text to array; stringify: array to JSONL; filter: keep lines where a JSON Pointer equals a value." }),
  text: Schema.optional(Schema.String).annotate({ description: "JSONL text for parse/filter." }),
  values: Schema.optional(Schema.Array(Schema.Unknown)).annotate({ description: "Array to serialize for stringify." }),
  pointer: Schema.optional(Schema.String).annotate({ description: "filter: JSON Pointer (e.g. /level) to test on each object." }),
  equals: Schema.optional(Schema.Unknown).annotate({ description: "filter: keep line when pointer value equals this (strict deep equality)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  values: Schema.optional(Schema.Array(Schema.Unknown)),
  text: Schema.optional(Schema.String),
  errors: Schema.optional(Schema.Array(Schema.Struct({ line: Schema.Number, error: Schema.String }))),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const lines = (text: string) => text.split(/\r?\n/).filter((l) => l.trim() !== "")

export const parseJsonl = (text: string): { values: unknown[]; errors: { line: number; error: string }[] } => {
  const values: unknown[] = []
  const errors: { line: number; error: string }[] = []
  lines(text).forEach((l, i) => {
    try { values.push(JSON.parse(l)) } catch (e) { errors.push({ line: i + 1, error: String(e) }) }
  })
  return { values, errors }
}

const resolve = (obj: unknown, pointer: string): unknown => {
  if (pointer === "" || pointer === "/") return obj
  return pointer.split("/").filter((s) => s !== "").reduce<unknown>((acc, part) => {
    const key = part.replace(/~1/g, "/").replace(/~0/g, "~")
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[key]
    return undefined
  }, obj)
}

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "stringify") {
    return { ok: true, text: (input.values ?? []).map((v) => JSON.stringify(v)).join("\n") }
  }
  const parsed = parseJsonl(input.text ?? "")
  if (input.action === "parse") {
    return { ok: parsed.errors.length === 0, values: parsed.values, errors: parsed.errors.length ? parsed.errors : undefined, error: parsed.errors.length ? parsed.errors[0].error : undefined }
  }
  const pointer = input.pointer ?? ""
  const filtered = parsed.values.filter((v) => JSON.stringify(resolve(v, pointer)) === JSON.stringify(input.equals))
  return { ok: parsed.errors.length === 0, values: filtered, text: filtered.map((v) => JSON.stringify(v)).join("\n"), errors: parsed.errors.length ? parsed.errors : undefined }
}

export const Plugin = {
  id: "opencode.tool.jsonl",
  effect: Effect.fn("JsonlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Work with JSON Lines: parse each line (reporting bad lines), serialize an array, or filter by a JSON Pointer value.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run jsonl", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `jsonl error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
