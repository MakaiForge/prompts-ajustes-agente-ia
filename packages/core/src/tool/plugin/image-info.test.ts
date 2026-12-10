import { describe, expect, test } from "bun:test"
import { inspect } from "./image-info"
describe("image-info", () => {
  test("png dims", () => {
    const b = Buffer.alloc(30)
    Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(b, 0)
    b.writeUInt32BE(640, 16); b.writeUInt32BE(480, 20)
    expect(inspect(b)).toEqual({ format: "png", width: 640, height: 480 })
  })
  test("gif dims", () => {
    const b = Buffer.alloc(12)
    b.write("GIF89a", 0, "ascii"); b.writeUInt16LE(10, 6); b.writeUInt16LE(20, 8)
    expect(inspect(b)).toEqual({ format: "gif", width: 10, height: 20 })
  })
  test("bmp dims", () => {
    const b = Buffer.alloc(30)
    b.write("BM", 0, "ascii"); b.writeInt32LE(7, 18); b.writeInt32LE(-9, 22)
    expect(inspect(b)).toEqual({ format: "bmp", width: 7, height: 9 })
  })
  test("desconhecido", () => {
    expect(inspect(Buffer.from([1,2,3,4]))).toEqual({ format: "unknown" })
  })
})
