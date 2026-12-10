import { describe, expect, test } from "bun:test"
import { run } from "./ip"
describe("ip", () => {
  test("parse v4 privado", () => {
    expect(run({ action: "parse", ip: "192.168.1.1" })).toMatchObject({ ok: true, version: 4, isPrivate: true })
  })
  test("parse v6", () => {
    expect(run({ action: "parse", ip: "::1" })).toMatchObject({ version: 6 })
  })
  test("cidr /24", () => {
    const r = run({ action: "cidr", cidr: "192.168.1.0/24" })
    expect(r).toMatchObject({ network: "192.168.1.0", broadcast: "192.168.1.255", firstHost: "192.168.1.1", lastHost: "192.168.1.254", hosts: 254 })
  })
  test("contain", () => {
    expect(run({ action: "contain", ip: "10.1.2.3", cidr: "10.0.0.0/8" }).contains).toBe(true)
    expect(run({ action: "contain", ip: "11.0.0.1", cidr: "10.0.0.0/8" }).contains).toBe(false)
  })
  test("int roundtrip", () => {
    const n = run({ action: "int", ip: "1.2.3.4" }).integer!
    expect(run({ action: "format", value: n }).text).toBe("1.2.3.4")
  })
  test("ip invalido", () => {
    expect(run({ action: "parse", ip: "999.1.1.1" }).ok).toBe(false)
  })
})
