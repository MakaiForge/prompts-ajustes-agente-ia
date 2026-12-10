import { describe, expect, test } from "bun:test"
import { run } from "./url"
describe("url", () => {
  test("parse", () => { const r = run({ action: "parse", url: "https://ex.com/p?a=1&b=2#h" }); expect(r.ok).toBe(true); const v: any = r.value; expect(v.host).toBe("ex.com"); expect(v.params.a).toBe("1") })
  test("join", () => { expect(run({ action: "join", url: "https://ex.com/a/b", relative: "../c" }).text).toBe("https://ex.com/c") })
  test("encode/decode", () => { const e = run({ action: "encode", text: "a b&c" }); expect(e.text).toBe("a%20b%26c"); expect(run({ action: "decode", text: e.text! }).text).toBe("a b&c") })
  test("url invalida", () => { expect(run({ action: "parse", url: "nao-e-url" }).ok).toBe(false) })
})