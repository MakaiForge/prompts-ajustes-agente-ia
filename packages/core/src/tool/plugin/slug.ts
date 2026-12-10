export * as SlugTool from "./slug.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "slug"

export const Input = Schema.Struct({
  text: Schema.String.annotate({ description: "Text to slugify." }),
  separator: Schema.optional(Schema.String).annotate({ description: "Separator (default '-')." }),
  lowercase: Schema.optional(Schema.Boolean).annotate({ description: "Lowercase (default true)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  const sep = input.separator ?? "-"
  const escaped = sep.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  let s = input.text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, sep)
  if (input.lowercase ?? true) s = s.toLowerCase()
  s = s.replace(new RegExp("^" + escaped + "+|" + escaped + "+$", "g"), "")
  return { ok: true, text: s }
}

export const Plugin = {
  id: "opencode.tool.slug",
  effect: Effect.fn("SlugTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Turn text into a URL-friendly slug (strips accents, collapses non-alphanumerics).",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run slug", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : "slug error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}