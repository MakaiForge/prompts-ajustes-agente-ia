export * as UuidTool from "./uuid.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "uuid"

export const Input = Schema.Struct({
  action: Schema.Literals(["generate", "validate", "version"]).annotate({
    description: "generate: new UUIDs (v4); validate: is it a UUID; version: which version.",
  }),
  count: Schema.optional(Schema.Number).annotate({ description: "generate: how many (default 1, max 100)." }),
  value: Schema.optional(Schema.String).annotate({ description: "validate/version: the UUID." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  values: Schema.optional(Schema.Array(Schema.String)),
  valid: Schema.optional(Schema.Boolean),
  version: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "generate") {
    const n = Math.min(Math.max(1, input.count ?? 1), 100)
    return { ok: true, values: Array.from({ length: n }, () => crypto.randomUUID()) }
  }
  const v = input.value ?? ""
  if (input.action === "validate") return { ok: true, valid: RE.test(v) }
  if (!RE.test(v)) return { ok: false, error: "not a UUID" }
  return { ok: true, version: Number(v[14]) }
}

export const Plugin = {
  id: "opencode.tool.uuid",
  effect: Effect.fn("UuidTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Generate (v4), validate, or read the version of UUIDs.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run uuid", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : "uuid error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}