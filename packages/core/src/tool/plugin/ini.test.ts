import { describe, expect, test } from "bun:test"
import { parseIni, run } from "./ini"
describe("ini", () => {
  test("parse secoes e chaves", () => {
    expect(parseIni("[a]\nx = 1\n; c\ny: 2")).toEqual({ a: { x: "1", y: "2" } })
  })
  test("chaves sem secao", () => {
    expect(parseIni("k = v")).toEqual({ "": { k: "v" } })
  })
  test("comentarios ignorados", () => {
    expect(parseIni("# c\n; c2\n[a]\nk=v")).toEqual({ a: { k: "v" } })
  })
  test("stringify", () => {
    const r = run({ action: "stringify", data: { a: { x: "1" }, "": { top: "t" } } })
    expect(r.text).toBe("[a]\nx = 1\n\ntop = t")
  })
  test("roundtrip", () => {
    const r = run({ action: "parse", text: "[s]\na = b" })
    expect(r.data).toEqual({ s: { a: "b" } })
  })
})
