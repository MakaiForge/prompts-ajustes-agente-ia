import { describe, expect, test } from "bun:test"
import { evaluate, run } from "./math"
describe("math", () => {
  test("precedencia", () => { expect(evaluate("1+2*3")).toBe(7) })
  test("parenteses e potencia", () => { expect(evaluate("(1+2)*3")).toBe(9); expect(evaluate("2^3^2")).toBe(512) })
  test("unario e pi", () => { expect(evaluate("-2+1")).toBe(-1); expect(Math.round(evaluate("pi*2"))).toBe(6) })
  test("erro", () => { expect(run({ expression: "1+" }).ok).toBe(false); expect(run({ expression: "1/0" }).ok).toBe(false) })
})