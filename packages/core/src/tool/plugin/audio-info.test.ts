import { describe, expect, test } from "bun:test"
import { inspect } from "./audio-info"
const wav = () => {
  const b = Buffer.alloc(44)
  b.write("RIFF", 0, "ascii"); b.write("WAVE", 8, "ascii")
  b.write("fmt ", 12, "ascii"); b.writeUInt32LE(16, 16)
  b.writeUInt16LE(2, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(176400, 28); b.writeUInt16LE(16, 34)
  b.write("data", 36, "ascii"); b.writeUInt32LE(88200, 40)
  return b
}
describe("audio-info", () => {
  test("wav metadata", () => {
    const r = inspect(wav())
    expect(r).toMatchObject({ format: "wav", channels: 2, sampleRate: 44100, bitsPerSample: 16, bitrate: 1411200, durationSeconds: 0.5 })
  })
  test("flac detectado", () => {
    expect(inspect(Buffer.from("fLaC....", "ascii")).format).toBe("flac")
  })
  test("mp3 id3", () => {
    expect(inspect(Buffer.from("ID3xxxx", "ascii")).format).toBe("mp3")
  })
  test("desconhecido", () => {
    expect(inspect(Buffer.from([0,1,2,3])).format).toBe("unknown")
  })
})
