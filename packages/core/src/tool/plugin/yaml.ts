export * as YamlTool from "./yaml.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import YAML from "yaml"
import { Permission } from "../../permission.js"

export const name = "yaml"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "stringify", "validate"]).annotate({ description: "parse: YAML text (single or multi-doc) to JSON; stringify: JSON value to YAML; validate: check syntax only." }),
  text: Schema.optional(Schema.String).annotate({ description: "YAML text for parse/validate." }),
  value: Schema.optional(Schema.Unknown).annotate({ description: "Value for stringify." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Unknown),
  documents: Schema.optional(Schema.Array(Schema.Unknown)),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    if (input.action === "stringify") return { ok: true, text: YAML.stringify(input.value ?? null) }
    const text = input.text ?? ""
    if (input.action === "validate") {
      YAML.parseAllDocuments(text).forEach((d) => { if (d.errors.length) throw d.errors[0] })
      return { ok: true }
    }
    const docs = YAML.parseAllDocuments(text)
    for (const d of docs) if (d.errors.length) throw d.errors[0]
    const values = docs.map((d) => d.toJS())
    return { ok: true, value: values.length === 1 ? values[0] : values, documents: values }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.yaml",
  effect: Effect.fn("YamlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse YAML (anchors, aliases, multi-document) to JSON, serialize a value to YAML, or validate syntax. Uses the yaml library.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run yaml", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `yaml error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
