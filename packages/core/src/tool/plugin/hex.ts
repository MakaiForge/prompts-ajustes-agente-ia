export * as HexTool from "./hex.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "hex"

export const Input = Schema.Struct({
  action: Schema.Literals(["encode", "decode", "dump"]).annotate({
    description: "encode: text to hex; decode: hex to text; dump: hexdump with offsets and ASCII.",
  }),
  text: Schema.String.annotate({ description: "Input text (encode/dump) or hex (decode)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    if (input.action === "encode") return { ok: true, text: Buffer.from(input.text, "utf8").toString("hex") }
    if (input.action === "decode") {
      const h = input.text.replace(/[^0-9a-f]/gi, "")
      if (h.length % 2) throw new Error("odd hex length")
      return { ok: true, text: Buffer.from(h, "hex").toString("utf8") }
    }
    const buf = Buffer.from(input.text, "utf8")
    const lines: string[] = []
    for (let o = 0; o < buf.length; o += 16) {
      const chunk = buf.subarray(o, o + 16)
      const hexPart = [...chunk].map((b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47)
      const ascii = [...chunk].map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ".")).join("")
      lines.push(o.toString(16).padStart(8, "0") + "  " + hexPart + "  |" + ascii + "|")
    }
    return { ok: true, text: lines.join("\n") }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.hex",
  effect: Effect.fn("HexTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Encode text to hex, decode hex to text, or produce a hexdump with offsets and ASCII.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run hex", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? (result.text ?? "") : "hex error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}