import { describe, expect, test } from "bun:test"
import { Input, Output } from "./regex.ts"
import { Schema } from "effect"

const decodeIn = Schema.decodeUnknownSync(Input)
const encodeOut = Schema.encodeUnknownSync(Output)

describe("regex tool", () => {
  test("input/output validam", () => {
    const input = decodeIn({ action: "replace", pattern: "a+", text: "baaa", replacement: "X" })
    expect(input.pattern).toBe("a+")
    expect(encodeOut({ ok: true, text: "bX" }).text).toBe("bX")
  })
  test("matches com grupos", () => {
    const out = encodeOut({ ok: true, matches: [{ value: "ab", index: 0, groups: ["a"] }] })
    expect(out.matches?.[0].groups).toEqual(["a"])
  })
})