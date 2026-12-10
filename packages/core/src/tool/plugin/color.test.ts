import { describe, expect, test } from "bun:test"
import { run } from "./color"
describe("color", () => {
  test("hex curto -> longo", () => { expect(run({ color: "#f00" }).hex).toBe("#ff0000") })
  test("rgb -> hsl", () => { const r = run({ color: "rgb(255,0,0)" }); expect(r.rgb).toEqual({ r: 255, g: 0, b: 0 }); expect(r.hsl).toEqual({ h: 0, s: 100, l: 50 }) })
  test("invalido", () => { expect(run({ color: "nope" }).ok).toBe(false) })
})