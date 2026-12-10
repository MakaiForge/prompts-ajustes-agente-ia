export * as ColorTool from "./color.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "color"

export const Input = Schema.Struct({
  color: Schema.String.annotate({ description: "A color: #rgb, #rrggbb or rgb(r,g,b)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  hex: Schema.optional(Schema.String),
  rgb: Schema.optional(Schema.Struct({ r: Schema.Number, g: Schema.Number, b: Schema.Number })),
  hsl: Schema.optional(Schema.Struct({ h: Schema.Number, s: Schema.Number, l: Schema.Number })),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const parseColor = (input: string): { r: number; g: number; b: number } | undefined => {
  const s = input.trim().toLowerCase()
  const h = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)
  if (h) {
    const x = h[1].length === 3 ? h[1].split("").map((c) => c + c).join("") : h[1]
    return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16) }
  }
  const r = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (r) return { r: Math.min(255, +r[1]), g: Math.min(255, +r[2]), b: Math.min(255, +r[3]) }
  return undefined
}

export const run = (input: typeof Input.Type): Output => {
  const rgb = parseColor(input.color)
  if (!rgb) return { ok: false, error: "unsupported color format" }
  const hex = "#" + [rgb.r, rgb.g, rgb.b].map((v) => v.toString(16).padStart(2, "0")).join("")
  const rn = rgb.r / 255, gn = rgb.g / 255, bn = rgb.b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), l = (max + min) / 2, d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let hh = 0
  if (d !== 0) {
    if (max === rn) hh = ((gn - bn) / d) % 6
    else if (max === gn) hh = (bn - rn) / d + 2
    else hh = (rn - gn) / d + 4
    hh *= 60
    if (hh < 0) hh += 360
  }
  return { ok: true, hex, rgb, hsl: { h: Math.round(hh), s: Math.round(s * 100), l: Math.round(l * 100) } }
}

export const Plugin = {
  id: "opencode.tool.color",
  effect: Effect.fn("ColorTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse a color and convert between hex, rgb and hsl.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run color", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : "color error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}