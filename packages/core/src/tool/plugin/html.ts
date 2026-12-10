export * as HtmlTool from "./html.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"


export const name = "html"

export const Input = Schema.Struct({
  action: Schema.Literals(["escape", "unescape", "stripTags", "extractLinks", "extractText"]).annotate({
    description: "escape/unescape entities; stripTags removes tags; extractLinks returns hrefs; extractText returns visible text.",
  }),
  text: Schema.String.annotate({ description: "HTML (or plain text for escape)." }),
})

export const Output = Schema.Struct({ ok: Schema.Boolean, text: Schema.optional(Schema.String), links: Schema.optional(Schema.Array(Schema.String)), error: Schema.optional(Schema.String) })
export type Output = typeof Output.Type

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }

export const run = (input: typeof Input.Type): Output => {
  const t = input.text
  switch (input.action) {
    case "escape":
      return { ok: true, text: t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;") }
    case "unescape":
      return { ok: true, text: t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
        if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m }
        return ENTITIES[e.toLowerCase()] ?? m
      }) }
    case "stripTags":
      return { ok: true, text: t.replace(/<[^>]*>/g, "") }
    case "extractLinks":
      return { ok: true, links: [...t.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]) }
    case "extractText":
      return { ok: true, text: t.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() }
  }
}

export const Plugin = {
  id: "opencode.tool.html",
  effect: Effect.fn("HtmlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Work with HTML: escape/unescape entities, strip tags, extract links or visible text.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run html", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `html error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}