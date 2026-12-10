export * as OscDecodeTool from "./osc-decode.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "osc-decode"

export const Input = Schema.Struct({
  hex: Schema.String.annotate({ description: "Pacote OSC em hexadecimal (ex.: capturado de OpenSeeFace/VMC/A X11)." }),
  endian: Schema.optional(Schema.Literals(["big", "little"])).annotate({ description: "Ordem dos bytes dos números (default big, padrão OSC)." }),
})

const Message = Schema.Struct({
  address: Schema.String,
  typeTags: Schema.String,
  args: Schema.Array(Schema.Unknown),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  messages: Schema.optional(Schema.Array(Message)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const readString = (buf: Buffer, off: number): { value: string; next: number } => {
  let end = off
  while (end < buf.length && buf[end] !== 0) end++
  const value = buf.toString("utf8", off, end)
  const next = off + Math.ceil((end - off + 1) / 4) * 4
  return { value, next }
}

export const decode = (buf: Buffer, endian: "big" | "little" = "big") => {
  const messages: { address: string; typeTags: string; args: unknown[] }[] = []
  let off = 0
  const bundle = buf.toString("ascii", 0, Math.min(8, buf.length)) === "#bundle\0"
  if (bundle) {
    // #bundle\0 + 8 bytes timetag + repeated (int32 size + element)
    const r32 = endian === "big" ? Buffer.prototype.readUInt32BE : Buffer.prototype.readUInt32LE
    off = 16
    while (off + 4 <= buf.length) {
      const size = r32.call(buf, off)
      off += 4
      const sub = buf.subarray(off, off + size)
      off += size
      messages.push(...decode(sub, endian).messages)
    }
    return { messages }
  }
  const addr = readString(buf, 0)
  const tags = readString(buf, addr.next)
  off = tags.next
  const args: unknown[] = []
  const rd = (t: string) => {
    if (t === "i") { const v = endian === "big" ? buf.readInt32BE(off) : buf.readInt32LE(off); off += 4; args.push(v) }
    else if (t === "f") { const v = endian === "big" ? buf.readFloatBE(off) : buf.readFloatLE(off); off += 4; args.push(v) }
    else if (t === "d") { const v = endian === "big" ? buf.readDoubleBE(off) : buf.readDoubleLE(off); off += 8; args.push(v) }
    else if (t === "h") { const v = endian === "big" ? buf.readBigInt64BE(off) : buf.readBigInt64LE(off); off += 8; args.push(v.toString()) }
    else if (t === "t") { off += 8; args.push("timetag") }
    else if (t === "s" || t === "S") { const s = readString(buf, off); off = s.next; args.push(s.value) }
    else if (t === "b") { const size = endian === "big" ? buf.readInt32BE(off) : buf.readInt32LE(off); off += 4; args.push("blob:" + size); off += Math.ceil(size / 4) * 4 }
    else if (t === "T") args.push(true)
    else if (t === "F") args.push(false)
    else if (t === "N") args.push(null)
  }
  for (const t of tags.value.slice(1)) rd(t)
  messages.push({ address: addr.value, typeTags: tags.value, args })
  return { messages }
}

export const run = (input: typeof Input.Type): Output => {
  try {
    const hex = input.hex.replace(/0x|\s|,|:/gi, "")
    if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2 !== 0) return { ok: false, error: "hex invalido" }
    const buf = Buffer.from(hex, "hex")
    return { ok: true, ...decode(buf, input.endian ?? "big") }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.osc-decode",
  effect: Effect.fn("OscDecodeTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Decodifica pacotes OSC/VMC a partir de hexdump: endereço, type tags e argumentos (int/float/double/string/blob). Suporta bundles.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run osc-decode", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `osc-decode error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
