import { describe, expect, test } from "bun:test"
import { parseCsv, run } from "./csv"
describe("csv", () => {
  test("parse simples", () => { expect(parseCsv("a,b\n1,2")).toEqual([["a","b"],["1","2"]]) })
  test("aspas e virgula dentro", () => { expect(parseCsv('x,"a,b"')).toEqual([["x","a,b"]]) })
  test("aspas duplicadas", () => { expect(parseCsv('"he said ""hi"""')).toEqual([['he said "hi"']]) })
  test("header vira objetos", () => { const r = run({ action: "parse", text: "a,b\n1,2", header: true }); expect(r.objects).toEqual([{ a: "1", b: "2" }]) })
  test("stringify", () => { const r = run({ action: "stringify", rows: [["a","b", "x,y"]] }); expect(r.text).toBe('a,b,"x,y"') })
})