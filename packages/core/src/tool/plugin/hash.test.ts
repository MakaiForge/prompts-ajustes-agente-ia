import { describe, expect, test } from "bun:test"
import { run } from "./hash"
describe("hash", () => {
  test("sha256 default", () => { expect(run({ text: "abc" }).digest).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") })
  test("md5", () => { expect(run({ text: "abc", algorithm: "md5" }).digest).toBe("900150983cd24fb0d6963f7d28e17f72") })
  test("base64", () => { expect(run({ text: "abc", encoding: "base64" }).ok).toBe(true) })
})