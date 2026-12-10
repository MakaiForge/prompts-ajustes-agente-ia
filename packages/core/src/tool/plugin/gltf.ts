export type GlbChunk = { type: string; length: number }
export type GltfJson = {
  asset?: { version?: string; generator?: string; minVersion?: string }
  scenes?: unknown[]
  nodes?: unknown[]
  meshes?: unknown[]
  materials?: unknown[]
  textures?: unknown[]
  images?: unknown[]
  animations?: unknown[]
  skins?: unknown[]
  accessors?: unknown[]
  bufferViews?: unknown[]
  extensionsUsed?: string[]
  extensionsRequired?: string[]
  extensions?: Record<string, unknown>
  [k: string]: unknown
}

export type Glb = { magic: string; version: number; length: number; chunks: GlbChunk[]; json: GltfJson; binLength: number }

// Lê um container GLB (VRM é GLB). Lança erro para formato inválido.
export const parseGlb = (buf: Buffer): Glb => {
  if (buf.length < 12) throw new Error("GLB menor que 12 bytes")
  const magic = buf.toString("ascii", 0, 4)
  if (magic !== "glTF") throw new Error("magic invalido: " + magic + " (esperado glTF)")
  const version = buf.readUInt32LE(4)
  const length = buf.readUInt32LE(8)
  const chunks: GlbChunk[] = []
  let json: GltfJson = {}
  let binLength = 0
  let off = 12
  while (off + 8 <= buf.length) {
    const clen = buf.readUInt32LE(off)
    const ctype = buf.readUInt32LE(off + 4)
    const data = buf.subarray(off + 8, off + 8 + clen)
    if (ctype === 0x4e4f534a) {
      chunks.push({ type: "JSON", length: clen })
      json = JSON.parse(data.toString("utf8"))
    } else if (ctype === 0x004e4942) {
      chunks.push({ type: "BIN", length: clen })
      binLength = clen
    } else {
      chunks.push({ type: ctype.toString(16), length: clen })
    }
    off += 8 + clen + ((4 - (clen % 4)) % 4)
  }
  return { magic, version, length, chunks, json, binLength }
}

// Escreve um GLB a partir do JSON e de um buffer binário opcional.
export const writeGlb = (json: unknown, bin?: Buffer): Buffer => {
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8")
  const jpad = (4 - (jsonBuf.length % 4)) % 4
  if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)])
  const parts: Buffer[] = []
  const jh = Buffer.alloc(8)
  jh.writeUInt32LE(jsonBuf.length, 0)
  jh.writeUInt32LE(0x4e4f534a, 4)
  parts.push(jh, jsonBuf)
  if (bin) {
    const bpad = (4 - (bin.length % 4)) % 4
    const binBuf = bpad ? Buffer.concat([bin, Buffer.alloc(bpad)]) : bin
    const bh = Buffer.alloc(8)
    bh.writeUInt32LE(binBuf.length, 0)
    bh.writeUInt32LE(0x004e4942, 4)
    parts.push(bh, binBuf)
  }
  const body = Buffer.concat(parts)
  const header = Buffer.alloc(12)
  header.write("glTF", 0, "ascii")
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + body.length, 8)
  return Buffer.concat([header, body])
}
