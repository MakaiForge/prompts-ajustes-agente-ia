export * as CssTool from "./css.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"


export const name = "css"

export const Input = Schema.Struct({
  action: Schema.Literals(["minify", "extractSelectors"]).annotate({ description: "minify: compact CSS; extractSelectors: list selectors." }),
  text: Schema.String.annotate({ description: "CSS source." }),
})

export const Output = Schema.Struct({ ok: Schema.Boolean, text: Schema.optional(Schema.String), selectors: Schema.optional(Schema.Array(Schema.String)), error: Schema.optional(Schema.String) })
export type Output = typeof Output.Type

export const minifyCss = (css: string): string =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~+])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim()

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "minify") return { ok: true, text: minifyCss(input.text) }
  const semComentario = input.text.replace(/\/\*[\s\S]*?\*\//g, "")
  const selectors = [...semComentario.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter(Boolean)
  return { ok: true, selectors }
}

export const Plugin = {
  id: "opencode.tool.css",
  effect: Effect.fn("CssTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Minify CSS or list its selectors.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run css", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `css error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}