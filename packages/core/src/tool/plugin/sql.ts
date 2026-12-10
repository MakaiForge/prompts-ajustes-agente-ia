export * as SqlTool from "./sql.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { sql } from "drizzle-orm"
import { Database } from "../../database/database.js"
import { Permission } from "../../permission.js"

export const name = "sql"

export const Input = Schema.Struct({
  query: Schema.String.annotate({ description: "A single SQL statement to run on the embedded SQLite database." }),
  params: Schema.optional(Schema.Array(Schema.Union([Schema.String, Schema.Number, Schema.Null]))).annotate({
    description: "Positional values for ? placeholders, in order.",
  }),
  allowWrite: Schema.optional(Schema.Boolean).annotate({
    description: "Allow INSERT/UPDATE/DELETE/DDL. Default false (read-only: SELECT/PRAGMA/EXPLAIN/WITH only).",
  }),
  limit: Schema.optional(Schema.Number).annotate({ description: "Max rows returned for reads (default 200)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  rows: Schema.optional(Schema.Array(Schema.Record(Schema.String, Schema.Unknown))),
  changes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const READ_ONLY = /^\s*(select|with|pragma|explain)\b/i

// Interpola ? placeholders de forma segura: cada parte vira um fragmento sql`${valor}`.
const build = (query: string, params: readonly (string | number | null)[]) => {
  const parts = query.split("?")
  if (params.length !== parts.length - 1)
    throw new Error(`expected ${parts.length - 1} params, got ${params.length}`)
  let frag = sql.raw(parts[0] ?? "")
  for (let i = 0; i < params.length; i++) frag = sql`${frag}${params[i]}${sql.raw(parts[i + 1] ?? "")}`
  return frag
}

export const Plugin = {
  id: "opencode.tool.sql",
  effect: Effect.fn("SqlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    const database = yield* Database.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Query the embedded SQLite database directly: list tables, inspect schema, or read rows. Read-only by default (SELECT/PRAGMA/EXPLAIN/WITH); set allowWrite to modify data. Use ? placeholders with params.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run sql", error })),
                Effect.flatMap(() =>
                  Effect.gen(function* () {
                    if (!input.allowWrite && !READ_ONLY.test(input.query))
                      return { ok: false, error: "write statement blocked: set allowWrite: true to run it" } as Output
                    const frag = build(input.query, input.params ?? [])
                    if (input.allowWrite && !READ_ONLY.test(input.query)) {
                      yield* database.db.run(frag)
                      const changes = yield* database.db.get<{ value: number }>(sql`SELECT changes() AS value`)
                      return { ok: true, changes: changes?.value ?? 0 } as Output
                    }
                    const rows = yield* database.db.all<Record<string, unknown>>(frag)
                    return { ok: true, rows: rows.slice(0, input.limit ?? 200) } as Output
                  }).pipe(Effect.orDie),
                ),
                Effect.map((output) => ({
                  output,
                  content: output.ok ? JSON.stringify(output.rows ?? { changes: output.changes }) : `SQL error: ${output.error}`,
                  metadata: { ok: output.ok },
                })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}