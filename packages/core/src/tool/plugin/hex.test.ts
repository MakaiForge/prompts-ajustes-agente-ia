import { describe, expect, test } from "bun:test"
import { run } from "./hex"
describe("hex", () => {
  test("encode/decode", () => { const e = run({ action: "encode", text: "ABC" }); expect(e.text).toBe("414243"); expect(run({ action: "decode", text: e.text! }).text).toBe("ABC") })
  test("dump", () => { const r = run({ action: "dump", text: "ABC" }); expect(r.text).toContain("00000000"); expect(r.text).toContain("|ABC|") })
  test("hex impar", () => { expect(run({ action: "decode", text: "abc" }).ok).toBe(false) })
})