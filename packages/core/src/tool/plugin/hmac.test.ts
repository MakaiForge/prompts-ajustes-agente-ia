import { describe, expect, test } from "bun:test"
import { run, sign } from "./hmac"
describe("hmac", () => {
  test("vetor conhecido RFC4231 sha256", () => {
    expect(sign("what do ya want for nothing?", "Jefe", "sha256")).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")
  })
  test("base64", () => {
    expect(sign("a", "k", "sha1", "base64")).toBe(Buffer.from(sign("a", "k", "sha1"), "hex").toString("base64"))
  })
  test("verify valido", () => {
    const mac = sign("msg", "key")
    expect(run({ action: "verify", text: "msg", key: "key", expected: mac }).valid).toBe(true)
  })
  test("verify invalido", () => {
    expect(run({ action: "verify", text: "msg", key: "key", expected: "deadbeef" }).valid).toBe(false)
  })
  test("verify exige expected", () => {
    expect(run({ action: "verify", text: "m", key: "k" }).ok).toBe(false)
  })
})
