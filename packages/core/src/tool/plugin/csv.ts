export * as CsvTool from "./csv.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"


export const name = "csv"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "stringify"]).annotate({ description: "parse: CSV text to rows/objects; stringify: rows (JSON) to CSV." }),
  text: Schema.optional(Schema.String).annotate({ description: "CSV text for parse." }),
  rows: Schema.optional(Schema.Array(Schema.Array(Schema.String))).annotate({ description: "Rows for stringify." }),
  delimiter: Schema.optional(Schema.String).annotate({ description: "Field delimiter (default ',')." }),
  header: Schema.optional(Schema.Boolean).annotate({ description: "parse: true returns objects keyed by the first row." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  rows: Schema.optional(Schema.Array(Schema.Array(Schema.String))),
  objects: Schema.optional(Schema.Array(Schema.Record(Schema.String, Schema.String))),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

// Parser CSV RFC4180 (aspas, aspas duplicadas, quebras dentro de campo).
export const parseCsv = (text: string, delimiter = ","): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === delimiter) { row.push(field); field = "" }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = "" }
    else if (c === "\r") { /* ignora */ }
    else field += c
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

const quote = (v: string, d: string) => (/["\n\r]/.test(v) || v.includes(d) ? '"' + v.replace(/"/g, '""') + '"' : v)

export const run = (input: typeof Input.Type): Output => {
  const d = input.delimiter ?? ","
  if (input.action === "parse") {
    const rows = parseCsv(input.text ?? "", d)
    if (input.header && rows.length > 0) {
      const head = rows[0]
      const objects = rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])))
      return { ok: true, rows, objects }
    }
    return { ok: true, rows }
  }
  const rows = input.rows ?? []
  return { ok: true, text: rows.map((r) => r.map((v) => quote(v, d)).join(d)).join("\n") }
}

export const Plugin = {
  id: "opencode.tool.csv",
  effect: Effect.fn("CsvTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse or build CSV (RFC4180, quotes, custom delimiter). parse returns rows and optionally objects keyed by header.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run csv", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `csv error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}