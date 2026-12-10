export * as TextTool from "./text.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "text"

const Acoes = ["diff", "sort", "unique", "count", "base64", "case"] as const

export const Input = Schema.Struct({
  action: Schema.Literals(Acoes).annotate({
    description:
      "diff: line diff between a and b; sort: sort lines; unique: remove duplicate lines; count: lines/words/chars; base64: encode/decode; case: upper/lower/title.",
  }),
  text: Schema.optional(Schema.String).annotate({ description: "Primary text (for diff: the left side 'a')." }),
  other: Schema.optional(Schema.String).annotate({ description: "diff only: the right side 'b'." }),
  mode: Schema.optional(Schema.Literals(["encode", "decode"])).annotate({
    description: "base64 only: encode (default) or decode.",
  }),
  to: Schema.optional(Schema.Literals(["upper", "lower", "title"])).annotate({
    description: "case only: target case (default lower).",
  }),
  reverse: Schema.optional(Schema.Boolean).annotate({ description: "sort only: descending." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  text: Schema.optional(Schema.String),
  added: Schema.optional(Schema.Number),
  removed: Schema.optional(Schema.Number),
  lines: Schema.optional(Schema.Number),
  words: Schema.optional(Schema.Number),
  chars: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

// Diff de linhas por LCS (saída estilo unified, sem cabeçalho de arquivo).
const diffLines = (a: string, b: string) => {
  const A = a.split("\n")
  const B = b.split("\n")
  const n = A.length
  const m = B.length
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i][j] = A[i] === B[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  const out: string[] = []
  let added = 0
  let removed = 0
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      out.push(" " + A[i])
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push("-" + A[i])
      removed++
      i++
    } else {
      out.push("+" + B[j])
      added++
      j++
    }
  }
  while (i < n) { out.push("-" + A[i++]); removed++ }
  while (j < m) { out.push("+" + B[j++]); added++ }
  return { text: out.join("\n"), added, removed }
}

const run = (input: typeof Input.Type): Output => {
  const text = input.text ?? ""
  switch (input.action) {
    case "diff": {
      const d = diffLines(text, input.other ?? "")
      return { ok: true, text: d.text, added: d.added, removed: d.removed }
    }
    case "sort": {
      const lines = text.split("\n").sort((x, y) => x.localeCompare(y))
      if (input.reverse) lines.reverse()
      return { ok: true, text: lines.join("\n") }
    }
    case "unique": {
      return { ok: true, text: [...new Set(text.split("\n"))].join("\n") }
    }
    case "count": {
      const lines = text === "" ? 0 : text.split("\n").length
      const words = text.trim() === "" ? 0 : text.trim().split(/\s+/).length
      return { ok: true, lines, words, chars: text.length }
    }
    case "base64": {
      try {
        const out = (input.mode ?? "encode") === "decode" ? Buffer.from(text, "base64").toString("utf8") : Buffer.from(text, "utf8").toString("base64")
        return { ok: true, text: out }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }
    case "case": {
      const to = input.to ?? "lower"
      const out = to === "upper" ? text.toUpperCase() : to === "title" ? text.replace(/\b\w/g, (c) => c.toUpperCase()) : text.toLowerCase()
      return { ok: true, text: out }
    }
  }
}

export const Plugin = {
  id: "opencode.tool.text",
  effect: Effect.fn("TextTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Manipulate text without shelling out: line diff of two texts, sort/unique lines, count lines/words/chars, base64 encode/decode, and case conversion. Returns the resulting text or counts.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run text", error })),
                Effect.map(() => {
                  const result = run(input)
                  const content = result.ok
                    ? result.text !== undefined
                      ? result.text
                      : JSON.stringify({ lines: result.lines, words: result.words, chars: result.chars })
                    : `text error: ${result.error}`
                  return { output: result, content, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}