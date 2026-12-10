export * as CronTool from "./cron.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "cron"

export const Input = Schema.Struct({
  action: Schema.Literals(["describe", "next"]).annotate({ description: "describe: explain a cron expression; next: upcoming run times from a start date." }),
  expression: Schema.String.annotate({ description: "5-field cron (min hour day month dow), supports * , - / and names." }),
  count: Schema.optional(Schema.Number).annotate({ description: "next: how many times (default 5, max 20)." }),
  from: Schema.optional(Schema.String).annotate({ description: "next: ISO start date (default now)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  description: Schema.optional(Schema.String),
  times: Schema.optional(Schema.Array(Schema.String)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const DOWS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

type Field = { min: number; max: number; values: Set<number> }

const names = (token: string, list: string[], offset: number) =>
  token.replace(/[a-z]{3}/gi, (m) => String(list.indexOf(m.toLowerCase()) + offset))

const parseField = (raw: string, min: number, max: number, list?: string[], offset = 0): Field | null => {
  const values = new Set<number>()
  for (const part of raw.split(",")) {
    let t = list ? names(part, list, offset) : part
    let step = 1
    const slash = t.split("/")
    if (slash.length === 2) { step = parseInt(slash[1], 10); if (!(step > 0)) return null; t = slash[0] }
    let lo = min, hi = max
    if (t === "*") { /* full range */ }
    else if (t.includes("-")) {
      const [a, b] = t.split("-")
      lo = parseInt(a, 10); hi = parseInt(b, 10)
    } else { lo = hi = parseInt(t, 10) }
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < min || hi > max || lo > hi) return null
    for (let v = lo; v <= hi; v += step) values.add(v)
  }
  return values.size ? { min, max, values } : null
}

const parseCron = (expr: string) => {
  const f = expr.trim().split(/\s+/)
  if (f.length !== 5) return null
  const minute = parseField(f[0], 0, 59)
  const hour = parseField(f[1], 0, 23)
  const day = parseField(f[2], 1, 31)
  const month = parseField(f[3], 1, 12, MONTHS, 1)
  const dow = parseField(f[4], 0, 6, DOWS, 0)
  if (!minute || !hour || !day || !month || !dow) return null
  return { minute, hour, day, month, dow, dayRaw: f[2], dowRaw: f[4] }
}

export const describe = (expr: string): string | null => {
  const c = parseCron(expr)
  if (!c) return null
  const list = (f: Field, size: number) => (f.values.size === size ? "every" : [...f.values].sort((a, b) => a - b).join(","))
  const dowNames = [...c.dow.values].sort((a, b) => a - b).map((d) => DOWS[d]).join(",")
  return `At minute ${list(c.minute, 60)} of hour ${list(c.hour, 24)} on day ${list(c.day, 31)} of month ${list(c.month, 12)} (${monthNames(c.month)}) and weekday ${dowNames}`
}

const monthNames = (f: Field) => [...f.values].sort((a, b) => a - b).map((m) => MONTHS[m - 1]).join(",")

const matches = (c: NonNullable<ReturnType<typeof parseCron>>, d: Date) => {
  if (!c.minute.values.has(d.getMinutes()) || !c.hour.values.has(d.getHours())) return false
  if (!c.month.values.has(d.getMonth() + 1)) return false
  // Regra cron: se dia e dia-da-semana ambos restritos, casa se UM bater; senao, o restrito decide.
  const dayRestricted = c.dayRaw !== "*"
  const dowRestricted = c.dowRaw !== "*"
  const dayOk = c.day.values.has(d.getDate())
  const dowOk = c.dow.values.has(d.getDay())
  if (dayRestricted && dowRestricted) return dayOk || dowOk
  if (dayRestricted) return dayOk
  if (dowRestricted) return dowOk
  return true
}

export const next = (expr: string, from: Date, count: number): Date[] | null => {
  const c = parseCron(expr)
  if (!c) return null
  const out: Date[] = []
  const d = new Date(from.getTime())
  d.setSeconds(0, 0)
  d.setMinutes(d.getMinutes() + 1)
  let guard = 0
  while (out.length < count && guard < 500_000) {
    guard++
    if (matches(c, d)) out.push(new Date(d.getTime()))
    d.setMinutes(d.getMinutes() + 1)
  }
  return out.length === count ? out : null
}

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "describe") {
    const desc = describe(input.expression)
    return desc ? { ok: true, description: desc } : { ok: false, error: "invalid cron expression" }
  }
  const from = input.from ? new Date(input.from) : new Date()
  if (Number.isNaN(from.getTime())) return { ok: false, error: "invalid from date" }
  const count = Math.max(1, Math.min(20, input.count ?? 5))
  const times = next(input.expression, from, count)
  return times ? { ok: true, times: times.map((t) => t.toISOString()) } : { ok: false, error: "invalid cron expression or no match" }
}

export const Plugin = {
  id: "opencode.tool.cron",
  effect: Effect.fn("CronTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Work with 5-field cron: describe an expression in words or compute the next run times (supports *, ranges, steps, lists, month/weekday names).",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run cron", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `cron error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
