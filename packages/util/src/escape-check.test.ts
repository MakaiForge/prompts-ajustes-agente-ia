import { describe, expect, test } from "bun:test"
import { scanText } from "./escape-check.js"

const kinds = (text: string) => scanText("a.ts", text).map((problem) => problem.kind)

describe("scanText", () => {
  test("the music.ts bug: a real newline inside a string literal", () => {
    const good = 'const rawLines = sourceText.split("\\n").map((line) => line)'
    const broken = 'const rawLines = sourceText.split("' + "\n" + '").map((line) => line)'
    expect(kinds(good)).toEqual([])
    expect(kinds(broken)).toContain("unterminated-string")
  })

  test("the music.ts bug: \\w, \\s and \\$ eaten from a regex", () => {
    const good = "const e = line.match(/^([A-Za-z_]\\w*):?\\s+equ\\s+(\\$?)([0-9A-Fa-f]+)/)"
    const broken = "const e = line.match(/^([A-Za-z_]w*):?s+equs+($?)([0-9A-Fa-f]+)/)"
    expect(kinds(good)).toEqual([])
    expect(kinds(broken)).toContain("eaten-escape")
  })

  test("a regex that never closes on its line", () => {
    expect(kinds("const r = /abc")).toEqual(["unterminated-regex"])
  })

  test("comments and prose are skipped", () => {
    expect(kinds("// it's the user's build, don't worry")).toEqual([])
    expect(kinds("/* a comment with a / slash")).toEqual([])
  })

  test("ordinary code with slashes and quotes is fine", () => {
    expect(kinds("const a = b / c; const tag = \"<div class='x'>\"; const r = /ab+c/gi")).toEqual([])
  })
})
