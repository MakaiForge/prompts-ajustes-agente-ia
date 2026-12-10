import { describe, expect, test } from "bun:test"
import { run } from "./osc-decode"
// /avatar/parameters/Blink ,f 0.5
const pad4 = (s: string) => { const b = Buffer.from(s + "\0", "utf8"); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]) }
const msg = Buffer.concat([pad4("/avatar/parameters/Blink"), pad4(",f"), Buffer.from([0x3f, 0x00, 0x00, 0x00])])
describe("osc-decode", () => {
  test("mensagem simples float", () => {
    const r = run({ hex: msg.toString("hex") })
    expect(r.ok).toBe(true)
    expect(r.messages![0].address).toBe("/avatar/parameters/Blink")
    expect(r.messages![0].args[0]).toBeCloseTo(0.5, 5)
  })
  test("int e string", () => {
    const m = Buffer.concat([Buffer.from("/x\0\0"), Buffer.from(",is\0"), Buffer.from([0, 0, 0, 7]), Buffer.from("hi\0\0")])
    const r = run({ hex: m.toString("hex") })
    expect(r.messages![0].args).toEqual([7, "hi"])
  })
  test("hex invalido", () => {
    expect(run({ hex: "zz" }).ok).toBe(false)
  })
})
