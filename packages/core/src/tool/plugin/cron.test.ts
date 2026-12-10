import { describe, expect, test } from "bun:test"
import { describe as desc, next, run } from "./cron"
describe("cron", () => {
  test("describe expressao comum", () => {
    expect(desc("*/15 9-17 * * mon-fri")).toContain("weekday mon,tue,wed,thu,fri")
  })
  test("expressao invalida", () => {
    expect(desc("bad")).toBeNull()
  })
  test("next a cada hora", () => {
    const t = next("0 * * * *", new Date("2026-01-01T10:30:00Z"), 3)!
    expect(t.map((d) => d.getHours())).toEqual([11, 12, 13])
  })
  test("step de minutos", () => {
    const t = next("*/30 * * * *", new Date("2026-01-01T10:05:00Z"), 2)!
    expect(t.map((d) => d.getMinutes())).toEqual([30, 0])
  })
  test("run invalido", () => {
    expect(run({ action: "next", expression: "x", from: "2026-01-01T00:00:00Z" }).ok).toBe(false)
  })
  test("count limitado a 20", () => {
    const r = run({ action: "next", expression: "* * * * *", from: "2026-01-01T00:00:00Z", count: 100 })
    expect(r.times!.length).toBe(20)
  })
})
