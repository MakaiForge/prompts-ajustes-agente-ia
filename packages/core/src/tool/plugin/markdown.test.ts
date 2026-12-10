import { describe, expect, test } from "bun:test"
import { extractLinks, headings, run, toPlainText } from "./markdown"
describe("markdown", () => {
  test("headings com slug e niveis", () => {
    expect(headings("# T\n## Sub A\n### Deep")).toEqual([
      { level: 1, title: "T", slug: "t" },
      { level: 2, title: "Sub A", slug: "sub-a" },
      { level: 3, title: "Deep", slug: "deep" },
    ])
  })
  test("slug duplicado recebe sufixo", () => {
    expect(headings("## X\n## X").map((h) => h.slug)).toEqual(["x", "x-1"])
  })
  test("ignora heading em code fence", () => {
    expect(headings("# Real\n```\n# falso\n```").length).toBe(1)
  })
  test("toc indentado", () => {
    expect(run({ action: "toc", text: "# A\n## B" }).text).toBe("- [A](#a)\n  - [B](#b)")
  })
  test("links inline e autolink", () => {
    expect(extractLinks("[x](http://a) <http://b>")).toEqual([{ text: "x", url: "http://a" }, { text: "http://b", url: "http://b" }])
  })
  test("texto puro remove sintaxe", () => {
    expect(toPlainText("# T\n**bold** [l](u) `c`")).toBe("T bold l c")
  })
})
