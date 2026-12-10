import { describe, expect, test } from "bun:test"
import { run } from "./dns"
describe("dns", () => {
  test("hostname obrigatorio", async () => {
    expect(await run({ action: "lookup" })).toMatchObject({ ok: false })
  })
  test("host invalido retorna erro sem lancar", async () => {
    const r = await run({ action: "resolve", hostname: "this-host-should-not-exist.invalid", record: "A" })
    expect(r.ok).toBe(false)
  })
})
