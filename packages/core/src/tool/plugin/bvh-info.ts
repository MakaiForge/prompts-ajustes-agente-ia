export * as BvhInfoTool from "./bvh-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"

export const name = "bvh-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Caminho do arquivo .bvh (captura de movimento)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  joints: Schema.optional(Schema.Number),
  channels: Schema.optional(Schema.Number),
  frames: Schema.optional(Schema.Number),
  frameTime: Schema.optional(Schema.Number),
  fps: Schema.optional(Schema.Number),
  durationSeconds: Schema.optional(Schema.Number),
  roots: Schema.optional(Schema.Array(Schema.String)),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    const text = readFileSync(input.path, "utf8")
    const lines = text.split(/\r?\n/)
    let joints = 0, channels = 0, frameTime = 0, frames = 0, roots: string[] = [], depth = -1
    for (const raw of lines) {
      const line = raw.trim()
      if (/^(ROOT|JOINT)\b/.test(line)) {
        const ind = raw.search(/\S/)
        if (depth === -1) depth = ind
        if (ind === depth) roots.push(line.split(/\s+/)[1])
        joints++
      }
      if (line.startsWith("CHANNELS")) channels += Number(line.split(/\s+/)[1]) || 0
      if (line.startsWith("Frame Time:")) frameTime = Number(line.split(/\s+/).pop())
      if (line.startsWith("Frames:")) frames = Number(line.split(/\s+/)[1])
    }
    const fps = frameTime ? +(1 / frameTime).toFixed(3) : undefined
    return { ok: true, joints, channels, frames, frameTime, fps, durationSeconds: frameTime && frames ? +((frames - 1) * frameTime).toFixed(3) : undefined, roots, bytes: Buffer.byteLength(text) }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.bvh-info",
  effect: Effect.fn("BvhInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Lê captura BVH: número de juntas, canais, frames, frame time, fps, duração e raízes.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run bvh-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `bvh-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
