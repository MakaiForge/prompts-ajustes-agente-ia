export * as ImageInfoTool from "./image-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"

export const name = "image-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Path to an image file." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  format: Schema.optional(Schema.String),
  width: Schema.optional(Schema.Number),
  height: Schema.optional(Schema.Number),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const inspect = (buf: Buffer): { format: string; width?: number; height?: number } => {
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return { format: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  if (buf.length >= 10 && buf.toString("ascii", 0, 3) === "GIF")
    return { format: "gif", width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) }
  if (buf.length >= 26 && buf.toString("ascii", 0, 2) === "BM")
    return { format: "bmp", width: buf.readInt32LE(18), height: Math.abs(buf.readInt32LE(22)) }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) return { format: "jpeg", ...jpegSize(buf) }
  if (buf.length >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const kind = buf.toString("ascii", 12, 16)
    if (kind === "VP8 ") return { format: "webp", width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
    if (kind === "VP8X") return { format: "webp", width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
    if (kind === "VP8L") { const b = buf.readUInt32LE(21); return { format: "webp", width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 } }
    return { format: "webp" }
  }
  return { format: "unknown" }
}

const jpegSize = (buf: Buffer): { width?: number; height?: number } => {
  let i = 2
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue }
    const marker = buf[i + 1]
    const len = buf.readUInt16BE(i + 2)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) }
    i += 2 + len
  }
  return {}
}

export const run = (input: typeof Input.Type): Output => {
  try {
    const buf = readFileSync(input.path)
    const info = inspect(buf)
    return { ok: true, ...info, bytes: buf.length }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.image-info",
  effect: Effect.fn("ImageInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Read image metadata from a file: format and dimensions for PNG, JPEG, GIF, BMP and WEBP (plus byte size).",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run image-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `image-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
