export * as AudioInfoTool from "./audio-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"

export const name = "audio-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Path to an audio file." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  format: Schema.optional(Schema.String),
  sampleRate: Schema.optional(Schema.Number),
  channels: Schema.optional(Schema.Number),
  bitsPerSample: Schema.optional(Schema.Number),
  bitrate: Schema.optional(Schema.Number),
  durationSeconds: Schema.optional(Schema.Number),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const inspect = (buf: Buffer): Partial<Output> & { format: string } => {
  if (buf.length >= 44 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE") {
    const channels = buf.readUInt16LE(22)
    const sampleRate = buf.readUInt32LE(24)
    const byteRate = buf.readUInt32LE(28)
    const bits = buf.readUInt16LE(34)
    let dataSize = 0
    for (let i = 12; i + 8 <= buf.length;) {
      const id = buf.toString("ascii", i, i + 4)
      const size = buf.readUInt32LE(i + 4)
      if (id === "data") { dataSize = size; break }
      i += 8 + size + (size % 2)
    }
    return { format: "wav", channels, sampleRate, bitsPerSample: bits, bitrate: byteRate * 8, durationSeconds: byteRate ? +(dataSize / byteRate).toFixed(3) : undefined }
  }
  if (buf.length >= 4 && buf.toString("ascii", 0, 4) === "fLaC") return { format: "flac" }
  if (buf.length >= 3 && buf.toString("ascii", 0, 3) === "ID3") return { format: "mp3" }
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return { format: "mp3/aac" }
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "OggS") return { format: "ogg" }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") return { format: "m4a/mp4" }
  return { format: "unknown" }
}

export const run = (input: typeof Input.Type): Output => {
  try {
    const buf = readFileSync(input.path)
    return { ok: true, ...inspect(buf), bytes: buf.length }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.audio-info",
  effect: Effect.fn("AudioInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Read audio metadata from a file: WAV (sample rate, channels, bit depth, bitrate, duration) and detect FLAC/MP3/OGG/M4A formats.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run audio-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `audio-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
