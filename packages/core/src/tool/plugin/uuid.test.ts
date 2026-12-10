import { describe, expect, test } from "bun:test"
import { run } from "./uuid"
describe("uuid", () => {
  test("generate 3", () => { const r = run({ action: "generate", count: 3 }); expect(r.values?.length).toBe(3) })
  test("validate", () => { expect(run({ action: "validate", value: crypto.randomUUID() }).valid).toBe(true); expect(run({ action: "validate", value: "x" }).valid).toBe(false) })
  test("version", () => { expect(run({ action: "version", value: crypto.randomUUID() }).version).toBe(4) })
})