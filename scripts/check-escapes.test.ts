import { describe, expect, test } from "bun:test"
import { scan } from "./check-escapes"

describe("scan", () => {
  test("a real newline inside a string is unterminated", () => {
    const broken = 'const rawLines = sourceText.split("\n").map((line) => line)\n'
    // The "\n" above is two characters only in this source; simulate the eaten form with a literal newline.
    const eaten = 'const rawLines = sourceText.split("' + "\n" + '").map((line) => line)\n'
    expect(scan("a.ts", broken)).toEqual([])
    expect(scan("a.ts", eaten)[0]?.kind).toBe("unterminated-string")
  })

  test("a regex whose \\w was eaten is reported", () => {
    const good = 'const e = line.match(/^([A-Za-z_]\\w*):?\\s+equ\\s+(\\$?)([0-9A-Fa-f]+)/)'
    const bad = 'const e = line.match(/^([A-Za-z_]w*):?s+equs+($?)([0-9A-Fa-f]+)/)'
    expect(scan("a.ts", good)).toEqual([])
    expect(scan("a.ts", bad).map((p) => p.kind)).toContain("eaten-escape")
  })

  test("template literals spanning lines are not flagged", () => {
    const text = "const a = `line one\nline two\n${x}`\nconst b = 1\n"
    expect(scan("a.ts", text)).toEqual([])
  })
})
