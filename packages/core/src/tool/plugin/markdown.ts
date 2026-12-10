export * as MarkdownTool from "./markdown.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "markdown"

export const Input = Schema.Struct({
  action: Schema.Literals(["toc", "headings", "links", "text"]).annotate({ description: "toc: outline with anchors; headings: heading list; links: [text](url) links; text: plain text without markdown syntax." }),
  text: Schema.String.annotate({ description: "Markdown source." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  text: Schema.optional(Schema.String),
  items: Schema.optional(Schema.Array(Schema.Struct({ level: Schema.Number, title: Schema.String, slug: Schema.String }))),
  links: Schema.optional(Schema.Array(Schema.Struct({ text: Schema.String, url: Schema.String }))),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const slugify = (title: string) =>
  title.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-")

export const headings = (text: string) => {
  const items: { level: number; title: string; slug: string }[] = []
  const seen = new Map<string, number>()
  let inFence = false
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue }
    if (inFence) continue
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (!m) continue
    const title = m[2].replace(/[*_`]/g, "")
    let slug = slugify(title)
    const n = seen.get(slug) ?? 0
    seen.set(slug, n + 1)
    if (n > 0) slug = slug + "-" + n
    items.push({ level: m[1].length, title, slug })
  }
  return items
}

export const extractLinks = (text: string) => {
  const links: { text: string; url: string }[] = []
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) links.push({ text: m[1], url: m[2] })
  for (const m of text.matchAll(/<(https?:\/\/[^>]+)>/g)) links.push({ text: m[1], url: m[1] })
  return links
}

export const toPlainText = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/(\*\*|__|\*|_|~~)/g, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim()

export const run = (input: typeof Input.Type): Output => {
  switch (input.action) {
    case "headings":
      return { ok: true, items: headings(input.text) }
    case "toc": {
      const items = headings(input.text)
      const min = items.reduce((m, h) => Math.min(m, h.level), 6)
      return { ok: true, items, text: items.map((h) => "  ".repeat(h.level - min) + "- [" + h.title + "](#" + h.slug + ")").join("\n") }
    }
    case "links":
      return { ok: true, links: extractLinks(input.text) }
    case "text":
      return { ok: true, text: toPlainText(input.text) }
  }
}

export const Plugin = {
  id: "opencode.tool.markdown",
  effect: Effect.fn("MarkdownTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Inspect Markdown: build a table of contents with anchors, list headings, extract links, or strip syntax to plain text.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run markdown", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `markdown error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
