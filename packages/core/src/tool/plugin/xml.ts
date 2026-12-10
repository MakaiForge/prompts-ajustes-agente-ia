export * as XmlTool from "./xml.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "xml"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "query", "text"]).annotate({ description: "parse: XML to tree; query: elements matching a tag (optionally under a parent); text: concatenated text content." }),
  text: Schema.String.annotate({ description: "XML source." }),
  tag: Schema.optional(Schema.String).annotate({ description: "query: element name to match." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  tree: Schema.optional(Schema.Unknown),
  matches: Schema.optional(Schema.Array(Schema.Unknown)),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

type Node = { name: string; attrs: Record<string, string>; children: Node[]; text: string }

const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m }
    const map: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
    return map[e.toLowerCase()] ?? m
  })

export const parseXml = (src: string): Node => {
  const root: Node = { name: "#root", attrs: {}, children: [], text: "" }
  const stack: Node[] = [root]
  let i = 0
  const token = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!(?:DOCTYPE|doctype)[^>]*>|<\/([^>]+)>|<([a-zA-Z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g
  let m: RegExpExecArray | null
  while ((m = token.exec(src))) {
    const [full, cdata, close, open, attrs, selfClose, text] = m
    if (full.startsWith("<!--") || full.startsWith("<?") || /^<!DOCTYPE/i.test(full)) continue
    if (cdata !== undefined) { stack[stack.length - 1].text += cdata; continue }
    if (close !== undefined) {
      const name = close.trim()
      for (let k = stack.length - 1; k > 0; k--) { if (stack[k].name === name) { stack.length = k; break } }
      continue
    }
    if (open !== undefined) {
      const node: Node = { name: open, attrs: {}, children: [], text: "" }
      if (attrs) for (const a of attrs.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) node.attrs[a[1]] = decode(a[2] ?? a[3] ?? "")
      stack[stack.length - 1].children.push(node)
      if (!selfClose) stack.push(node)
      continue
    }
    if (text !== undefined) stack[stack.length - 1].text += decode(text)
    i++
  }
  return root
}

const collectText = (n: Node): string => [n.text, ...n.children.map(collectText)].join("")

const find = (n: Node, tag: string): Node[] => {
  const out: Node[] = []
  for (const c of n.children) { if (c.name === tag) out.push(c); out.push(...find(c, tag)) }
  return out
}

const toPlain = (n: Node): unknown =>
  n.children.length === 0
    ? (Object.keys(n.attrs).length ? { ...n.attrs, text: n.text.trim() } : n.text.trim())
    : { attrs: Object.keys(n.attrs).length ? n.attrs : undefined, children: n.children.map((c) => ({ [c.name]: toPlain(c) })) }

export const run = (input: typeof Input.Type): Output => {
  const root = parseXml(input.text)
  if (input.action === "text") return { ok: true, text: collectText(root).replace(/\s+/g, " ").trim() }
  if (input.action === "query") {
    const tag = input.tag ?? ""
    if (!tag) return { ok: false, error: "query requires tag" }
    return { ok: true, matches: find(root, tag).map((n) => ({ attrs: n.attrs, text: collectText(n).trim() })) }
  }
  return { ok: true, tree: toPlain(root) }
}

export const Plugin = {
  id: "opencode.tool.xml",
  effect: Effect.fn("XmlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse XML into a tree, query elements by tag with their attributes/text, or extract plain text. Handles CDATA, comments, entities and self-closing tags.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run xml", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `xml error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
