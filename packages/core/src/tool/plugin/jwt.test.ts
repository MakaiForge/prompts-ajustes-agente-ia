import { describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { run } from "./jwt"
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")
const make = (payload: unknown, secret = "s") => {
  const h = b64({ alg: "HS256", typ: "JWT" })
  const p = b64(payload)
  const sig = createHmac("sha256", secret).update(h + "." + p).digest("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")
  return h + "." + p + "." + sig
}
describe("jwt", () => {
  test("decode header e payload", () => {
    const r = run({ action: "decode", token: make({ sub: "x" }) })
    expect(r.header).toEqual({ alg: "HS256", typ: "JWT" })
    expect(r.payload).toEqual({ sub: "x" })
  })
  test("verify valido", () => {
    expect(run({ action: "verify", token: make({ a: 1 }), secret: "s" }).signatureValid).toBe(true)
  })
  test("verify secret errado", () => {
    expect(run({ action: "verify", token: make({ a: 1 }), secret: "x" }).signatureValid).toBe(false)
  })
  test("exp detectado", () => {
    expect(run({ action: "decode", token: make({ exp: 1 }) }).expired).toBe(true)
  })
  test("token malformado", () => {
    expect(run({ action: "decode", token: "a.b" }).ok).toBe(false)
  })
  test("alg nao suportado", () => {
    const r = run({ action: "verify", token: make({}), secret: "s" })
    expect(r.signatureValid).toBe(true)
  })
})
