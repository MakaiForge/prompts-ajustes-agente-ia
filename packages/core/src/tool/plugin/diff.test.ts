import { describe, expect, test } from "bun:test"
import { diffText } from "./diff"

describe("diffText", () => {
  test("iguais", () => {
    const d = diffText("a\nb", "a\nb")
    expect(d.same).toBe(true)
    expect(d.added).toBe(0)
  })
  test("uma troca", () => {
    const d = diffText("a\nb\nc", "a\nx\nc")
    expect(d.same).toBe(false)
    expect(d.added).toBe(1)
    expect(d.removed).toBe(1)
    expect(d.text).toContain("-b")
    expect(d.text).toContain("+x")
    expect(d.text).toContain("@@ ")
  })
  test("adição no fim", () => {
    const d = diffText("a", "a\nb")
    expect(d.added).toBe(1)
    expect(d.removed).toBe(0)
  })
})