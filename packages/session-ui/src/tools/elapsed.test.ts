import { describe, expect, test } from "bun:test"
import { formatElapsed } from "./elapsed"

const i18n = {
  locale: () => "en",
  t: (key: string, params?: Record<string, string>) => key + " " + JSON.stringify(params ?? {}),
} as any

describe("formatElapsed", () => {
  test("segundos abaixo de 1 minuto", () => {
    expect(formatElapsed(45, i18n)).toContain("ui.message.duration.seconds")
    expect(formatElapsed(45, i18n)).toContain("45")
  })
  test("minutos e segundos", () => {
    const r = formatElapsed(125, i18n)
    expect(r).toContain("ui.message.duration.minutesSeconds")
    expect(r).toContain("2")
    expect(r).toContain("5")
  })
  test("horas", () => {
    expect(formatElapsed(3700, i18n)).toContain("ui.message.duration.hoursMinutes")
  })
  test("negativo vira zero", () => {
    expect(formatElapsed(-5, i18n)).toContain("0")
  })
})