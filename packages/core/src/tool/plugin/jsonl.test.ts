import { describe, expect, test } from "bun:test"
import { parseJsonl, run } from "./jsonl"
describe("jsonl", () => {
  test("parse linhas validas", () => {
    expect(parseJsonl('{"a":1}\n{"b":2}').values).toEqual([{ a: 1 }, { b: 2 }])
  })
  test("linha invalida vira erro com numero", () => {
    const r = parseJsonl('{"a":1}\nnope')
    expect(r.values).toEqual([{ a: 1 }])
    expect(r.errors[0].line).toBe(2)
  })
  test("stringify", () => {
    expect(run({ action: "stringify", values: [{ a: 1 }, 2] }).text).toBe('{"a":1}\n2')
  })
  test("filter por pointer", () => {
    const r = run({ action: "filter", text: '{"l":"x"}\n{"l":"y"}\n{"l":"x"}', pointer: "/l", equals: "x" })
    expect(r.values).toEqual([{ l: "x" }, { l: "x" }])
  })
  test("pointer aninhado com escape", () => {
    const r = run({ action: "filter", text: '{"a":{"b~c":1}}', pointer: "/a/b~0c", equals: 1 })
    expect(r.values).toEqual([{ a: { "b~c": 1 } }])
  })
})
