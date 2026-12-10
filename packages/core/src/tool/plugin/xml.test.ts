import { describe, expect, test } from "bun:test"
import { parseXml, run } from "./xml"
describe("xml", () => {
  test("parse arvore simples", () => {
    const r = run({ action: "parse", text: "<a><b>hi</b></a>" })
    expect(r.tree).toEqual({ children: [{ a: { children: [{ b: "hi" }] } }] })
  })
  test("atributos e self-closing", () => {
    const r = run({ action: "query", text: '<r><i id="1"/><i id="2">x</i></r>', tag: "i" })
    expect(r.matches).toEqual([{ attrs: { id: "1" }, text: "" }, { attrs: { id: "2" }, text: "x" }])
  })
  test("entidades decodificadas", () => {
    expect(run({ action: "text", text: "<p>a &amp; b &lt; c</p>" }).text).toBe("a & b < c")
  })
  test("CDATA e comentario", () => {
    expect(run({ action: "text", text: "<x><![CDATA[raw <b>]]><!-- c -->z</x>" }).text).toBe("raw <b>z")
  })
  test("query exige tag", () => {
    expect(run({ action: "query", text: "<a/>" }).ok).toBe(false)
  })
  test("parse nao lanca em malformado", () => {
    expect(() => parseXml("<a><b></a>")).not.toThrow()
  })
})
