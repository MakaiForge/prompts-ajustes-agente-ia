export * as ArchiveTool from "./archive.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { gunzipSync, gzipSync } from "node:zlib"
import { Permission } from "../../permission.js"

export const name = "archive"

export const Input = Schema.Struct({
  action: Schema.Literals(["list", "extract", "create", "gzip", "gunzip"]).annotate({ description: "list/extract: read a .zip or .tar(.gz); create: zip a directory; gzip/gunzip: compress a file." }),
  path: Schema.optional(Schema.String).annotate({ description: "Archive path for list/extract (or source file for gzip/gunzip)." }),
  source: Schema.optional(Schema.String).annotate({ description: "create: directory to zip. gzip/gunzip: input file." }),
  dest: Schema.optional(Schema.String).annotate({ description: "Output file (create/gzip/gunzip) or extraction directory (extract)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  entries: Schema.optional(Schema.Array(Schema.Struct({ name: Schema.String, size: Schema.Number }))),
  written: Schema.optional(Schema.Array(Schema.String)),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

// --- tar (ustar) reader ---
const readTar = (buf: Buffer): { name: string; data: Buffer }[] => {
  const out: { name: string; data: Buffer }[] = []
  let off = 0
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512)
    if (header.every((b) => b === 0)) break
    const name = header.toString("ascii", 0, 100).replace(/\0.*$/, "")
    const size = parseInt(header.toString("ascii", 124, 136).replace(/\0.*$/, "").trim(), 8) || 0
    const type = String.fromCharCode(header[156])
    off += 512
    if (type === "0" || type === "\0" || type === "") out.push({ name, data: buf.subarray(off, off + size) })
    off += Math.ceil(size / 512) * 512
  }
  return out
}

// --- zip (store, sem compressao) ---
const readZip = (buf: Buffer): { name: string; data: Buffer }[] => {
  const out: { name: string; data: Buffer }[] = []
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (eocd < 0) throw new Error("not a zip (no EOCD)")
  let count = buf.readUInt16LE(eocd + 10)
  let off = buf.readUInt32LE(eocd + 16)
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break
    const method = buf.readUInt16LE(off + 10)
    const csize = buf.readUInt32LE(off + 20)
    const nameLen = buf.readUInt16LE(off + 28)
    const extraLen = buf.readUInt16LE(off + 30)
    const commentLen = buf.readUInt16LE(off + 32)
    const localOff = buf.readUInt32LE(off + 42)
    const name = buf.toString("utf8", off + 46, off + 46 + nameLen)
    const lnameLen = buf.readUInt16LE(localOff + 26)
    const lextraLen = buf.readUInt16LE(localOff + 28)
    const dataStart = localOff + 30 + lnameLen + lextraLen
    const raw = buf.subarray(dataStart, dataStart + csize)
    if (method === 0) out.push({ name, data: raw })
    else if (method === 8) out.push({ name, data: Buffer.from(Bun.inflateSync(new Uint8Array(raw))) })
    else throw new Error("unsupported zip method " + method)
    off += 46 + nameLen + extraLen + commentLen
  }
  return out
}

const writeZip = (entries: { name: string; data: Buffer }[]): Buffer => {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, "utf8")
    const crc = Bun.hash.crc32(e.data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(e.data.length, 18)
    local.writeUInt32LE(e.data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    const localRec = Buffer.concat([local, nameBuf, e.data])
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(e.data.length, 20)
    central.writeUInt32LE(e.data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(Buffer.concat([central, nameBuf]))
    locals.push(localRec)
    offset += localRec.length
  }
  const cd = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, eocd])
}

const walk = (dir: string, base = dir): { name: string; data: Buffer }[] => {
  const out: { name: string; data: Buffer }[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full, base))
    else out.push({ name: relative(base, full).split("\\").join("/"), data: readFileSync(full) })
  }
  return out
}

export const run = (input: typeof Input.Type): Output => {
  try {
    if (input.action === "gzip" || input.action === "gunzip") {
      const src = input.source ?? input.path
      if (!src || !input.dest) return { ok: false, error: "gzip/gunzip need source and dest" }
      const buf = readFileSync(src)
      const out = input.action === "gzip" ? gzipSync(buf) : gunzipSync(buf)
      writeFileSync(input.dest, out)
      return { ok: true, bytes: out.length, written: [input.dest] }
    }
    if (input.action === "create") {
      if (!input.source || !input.dest) return { ok: false, error: "create needs source dir and dest" }
      const entries = walk(input.source)
      writeFileSync(input.dest, writeZip(entries))
      return { ok: true, written: entries.map((e) => e.name), bytes: statSync(input.dest).size }
    }
    if (!input.path) return { ok: false, error: "path required" }
    const buf = readFileSync(input.path)
    const isZip = buf.length >= 4 && buf.readUInt32LE(0) === 0x04034b50
    const isGz = buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b
    let entries: { name: string; data: Buffer }[]
    if (isZip) entries = readZip(buf)
    else if (isGz) entries = readTar(gunzipSync(buf))
    else entries = readTar(buf)
    if (input.action === "list") return { ok: true, entries: entries.map((e) => ({ name: e.name, size: e.data.length })) }
    const dest = input.dest ?? "."
    const written: string[] = []
    for (const e of entries) {
      const target = join(dest, e.name)
      if (e.name.endsWith("/")) { mkdirSync(target, { recursive: true }); continue }
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, e.data)
      written.push(e.name)
    }
    return { ok: true, written }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.archive",
  effect: Effect.fn("ArchiveTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Work with archives without external tools: list/extract zip and tar(.gz), create a zip from a directory, gzip/gunzip a file.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run archive", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `archive error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
