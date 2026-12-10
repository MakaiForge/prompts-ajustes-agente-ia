import { describe, expect, test } from "bun:test"
import { run } from "./yaml"
describe("yaml", () => {
  test("parse simples", () => {
    expect(run({ action: "parse", text: "a: 1\nb: [x, y]" }).value).toEqual({ a: 1, b: ["x", "y"] })
  })
  test("anchors e aliases", () => {
    const r = run({ action: "parse", text: "base: &b { x: 1 }\nderived: *b" })
    expect(r.value).toEqual({ base: { x: 1 }, derived: { x: 1 } })
  })
  test("multi-documento", () => {
    const r = run({ action: "parse", text: "---\na: 1\n---\nb: 2" })
    expect(r.documents).toEqual([{ a: 1 }, { b: 2 }])
  })
  test("stringify", () => {
    expect(run({ action: "stringify", value: { a: 1 } }).text).toBe("a: 1\n")
  })
  test("validate invalido", () => {
    expect(run({ action: "validate", text: "a: [1, 2" }).ok).toBe(false)
  })
  test("parse invalido retorna erro", () => {
    expect(run({ action: "parse", text: "key: : :" }).ok).toBe(false)
  })
})
