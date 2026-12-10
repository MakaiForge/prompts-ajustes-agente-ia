import { describe, expect, test } from "bun:test"
import { parseToml, run } from "./toml"
describe("toml", () => {
  test("chaves e tipos", () => {
    expect(parseToml('a = 1\nb = "x"\nc = true\nd = 1.5')).toEqual({ a: 1, b: "x", c: true, d: 1.5 })
  })
  test("tabelas e aninhadas", () => {
    expect(parseToml('[a]\nx = 1\n[a.b]\ny = 2')).toEqual({ a: { x: 1, b: { y: 2 } } })
  })
  test("array e array de tabelas", () => {
    expect(parseToml('arr = [1, 2, "z"]\n[[item]]\nn = 1\n[[item]]\nn = 2')).toEqual({ arr: [1, 2, "z"], item: [{ n: 1 }, { n: 2 }] })
  })
  test("inline table", () => {
    expect(parseToml('p = { x = 1, y = "a" }')).toEqual({ p: { x: 1, y: "a" } })
  })
  test("comentario ignorado", () => {
    expect(parseToml('# c\na = 1 # inline')).toEqual({ a: 1 })
  })
  test("stringify", () => {
    expect(run({ action: "stringify", value: { a: 1, s: { b: "x" } } }).text).toBe('a = 1\n\n[s]\nb = "x"')
  })
  test("linha invalida vira erro", () => {
    expect(run({ action: "parse", text: "garbage" }).ok).toBe(false)
  })
})
