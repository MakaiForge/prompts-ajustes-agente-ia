export * as DiffTool from "./diff.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { FSUtil } from "@opencode/util/fs-util"
import { Permission } from "../../permission.js"

export const name = "diff"

export const Input = Schema.Struct({
  a: Schema.String.annotate({ description: "Path of the left file." }),
  b: Schema.String.annotate({ description: "Path of the right file." }),
  context: Schema.optional(Schema.Number).annotate({ description: "Unchanged lines shown around each hunk (default 3)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  same: Schema.optional(Schema.Boolean),
  added: Schema.optional(Schema.Number),
  removed: Schema.optional(Schema.Number),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const lcs = (A: string[], B: string[]) => {
  const n = A.length, m = B.length
  const t: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    t[i][j] = A[i] === B[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  return t
}

type Op = { tag: "=" | "-" | "+"; line: string; aIndex: number; bIndex: number }

// Diff de linhas com hunks (estilo unified) e contagem de adicionadas/removidas.
export const diffText = (a: string, b: string, context = 3) => {
  const A = a.split("\n"), B = b.split("\n"), t = lcs(A, B)
  const ops: Op[] = []
  let i = 0, j = 0
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { ops.push({ tag: "=", line: A[i], aIndex: i, bIndex: j }); i++; j++ }
    else if (t[i + 1][j] >= t[i][j + 1]) { ops.push({ tag: "-", line: A[i], aIndex: i, bIndex: j }); i++ }
    else { ops.push({ tag: "+", line: B[j], aIndex: i, bIndex: j }); j++ }
  }
  while (i < A.length) { ops.push({ tag: "-", line: A[i], aIndex: i, bIndex: j }); i++ }
  while (j < B.length) { ops.push({ tag: "+", line: B[j], aIndex: i, bIndex: j }); j++ }
  const added = ops.filter((o) => o.tag === "+").length
  const removed = ops.filter((o) => o.tag === "-").length
  if (added === 0 && removed === 0) return { same: true, added: 0, removed: 0, text: "" }
  // Agrupa em hunks com contexto.
  const changed = ops.map((o, idx) => (o.tag === "=" ? -1 : idx)).filter((x) => x >= 0)
  const hunks: string[] = []
  let last = -1
  for (const idx of changed) {
    if (idx <= last) continue
    const start = Math.max(0, idx - context)
    const end = Math.min(ops.length, idx + context + 1)
    // estende até incluir todas as mudanças próximas
    let e = end
    for (let k = end; k < ops.length; k++) {
      if (ops[k].tag !== "=") { if (k - e <= 2 * context) e = k + context + 1 }
    }
    last = e
    const slice = ops.slice(start, Math.min(e, ops.length))
    const aStart = slice[0].aIndex + 1, bStart = slice[0].bIndex + 1
    const aLen = slice.filter((o) => o.tag !== "+").length
    const bLen = slice.filter((o) => o.tag !== "-").length
    hunks.push(`@@ -${aStart},${aLen} +${bStart},${bLen} @@`)
    hunks.push(...slice.map((o) => (o.tag === "=" ? " " : o.tag) + o.line))
  }
  return { same: false, added, removed, text: hunks.join("\n") }
}

export const Plugin = {
  id: "opencode.tool.diff",
  effect: Effect.fn("DiffTool.Plugin")(function* (ctx: Context) {
    const fs = yield* FSUtil.Service
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Compare two files line by line and return a unified-style diff with added/removed counts.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run diff", error })),
                Effect.flatMap(() =>
                  Effect.gen(function* () {
                    const a = yield* fs.readFileStringSafe(input.a)
                    const b = yield* fs.readFileStringSafe(input.b)
                    if (a === undefined) return { ok: false, error: `cannot read ${input.a}` } as Output
                    if (b === undefined) return { ok: false, error: `cannot read ${input.b}` } as Output
                    const d = diffText(a, b, input.context ?? 3)
                    return { ok: true, ...d } as Output
                  }).pipe(Effect.orDie),
                ),
                Effect.map((output) => ({
                  output,
                  content: output.ok
                    ? output.same
                      ? "files are identical"
                      : `${output.added} added, ${output.removed} removed\n${output.text}`
                    : `diff error: ${output.error}`,
                  metadata: { ok: output.ok },
                })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}