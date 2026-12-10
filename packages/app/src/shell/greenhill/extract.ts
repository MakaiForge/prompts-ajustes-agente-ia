// Regenerates the Green Hill data module from the user's local Sonic 1 asset archive.
// The archive holds data extracted from the user's own ROM; nothing here is redistributed.
//
//   bun packages/app/src/shell/greenhill/extract.ts [sonic-folder] [s1disasm-folder]
//
// The graphic archives come from the sonic folder (default "sonic/" in the working directory):
//   original-graphics-source.zip  (art, layouts, palettes)
//   original-sprite-mappings.zip  (Sonic's sprite frame mappings)
// Collision, object placements, animation scripts and lookup tables come from a local
// s1disasm checkout (default /tmp/s1disasm).
//
// The output is data/assets.ts: every resource as a base64 string, which Vite and bun both
// import without touching binary files.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { enigma, kosinski, nemesis } from "./decode"

const source = process.argv[2] ?? "sonic"
const disasm = process.argv[3] ?? "/tmp/s1disasm"
const graphicsZip = join(source, "original-graphics-source.zip")
const spritesZip = join(source, "original-sprite-mappings.zip")
const output = join(import.meta.dir, "data")
mkdirSync(output, { recursive: true })

// The zips are read through the system unzip, which keeps this script dependency-free.
const readZipEntry = async (zip: string, entry: string) => {
  const proc = Bun.spawn(["unzip", "-p", zip, entry], { stdout: "pipe", stderr: "pipe" })
  const bytes = new Uint8Array(await new Response(proc.stdout).arrayBuffer())
  if ((await proc.exited) !== 0) throw new Error(`missing zip entry: ${entry}`)
  return bytes
}
const readDisasm = (path: string) => new Uint8Array(readFileSync(join(disasm, path)))

const assets: Record<string, Uint8Array> = {}
const text = (data: Uint8Array) => new TextDecoder().decode(data)

// ---------------------------------------------------------------------------
// Level graphics and data
// ---------------------------------------------------------------------------
assets.ghz8x8 = nemesis(await readZipEntry(graphicsZip, "source/artnem/8x8 - GHZ1.nem"))
assets.ghz8x8Second = nemesis(await readZipEntry(graphicsZip, "source/artnem/8x8 - GHZ2.nem"))
const packWords = (words: Uint16Array) => {
  const bytes = new Uint8Array(words.length * 2)
  for (let index = 0; index < words.length; index++) {
    bytes[index * 2] = words[index]! >> 8
    bytes[index * 2 + 1] = words[index]! & 0xff
  }
  return bytes
}
assets.ghz16x16 = packWords(enigma(await readZipEntry(graphicsZip, "source/map16/GHZ.eni")))
assets.ghzChunks = kosinski(await readZipEntry(graphicsZip, "source/map256/GHZ.kos"))
assets.ghz1Layout = await readZipEntry(graphicsZip, "source/levels/ghz1.bin")
assets.ghzBgLayout = await readZipEntry(graphicsZip, "source/levels/ghzbg.bin")
assets.ghzPalette = await readZipEntry(graphicsZip, "source/palette/Green Hill Zone.bin")
assets.sonicPalette = await readZipEntry(graphicsZip, "source/palette/Sonic.bin")
// Col_GHZ sits directly in front of the other zones' collision index tables in the
// ROM (ColPointers is a contiguous list), and the GHZ layout references a few block
// ids past GHZ's own 410 bytes. Reading the whole region reproduces what the game
// actually does on hardware instead of silently clamping to the GHZ table.
const collisionZones = ["GHZ", "LZ", "MZ", "SLZ", "SYZ", "SBZ"]
const collisionIndexRegion = collisionZones.map((zone) => readDisasm(`collide/${zone}.bin`))
assets.collisionIndex = (() => {
  const total = collisionIndexRegion.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of collisionIndexRegion) {
    out.set(part, offset)
    offset += part.length
  }
  return out
})()
assets.collisionArray = readDisasm("collide/Collision Array (Normal).bin")
assets.collisionArrayRotated = readDisasm("collide/Collision Array (Rotated).bin")
assets.angleMap = readDisasm("collide/Angle Map.bin")
assets.startPos = readDisasm("startpos/ghz1.bin")
assets.objectPositions = readDisasm("objpos/ghz1.bin")

// ---------------------------------------------------------------------------
// Sonic's art, sprite mappings, dynamic pattern load cues and animation script
// ---------------------------------------------------------------------------
assets.sonicArt = await readZipEntry(graphicsZip, "source/artunc/Sonic.unc")

// The sprite-mapping archive keeps one file per frame plus a table of frame offsets.
const sonicFrames: Uint8Array[] = []
for (let index = 0; ; index++) {
  const name = `original-mappings/Sonic/frame-${String(index).padStart(3, "0")}.bin`
  const proc = Bun.spawn(["unzip", "-p", spritesZip, name], { stdout: "pipe", stderr: "pipe" })
  const bytes = new Uint8Array(await new Response(proc.stdout).arrayBuffer())
  if ((await proc.exited) !== 0) break
  sonicFrames.push(bytes)
}
assets.sonicFrames = (() => {
  const total = sonicFrames.reduce((sum, frame) => sum + frame.length, 0)
  const out = new Uint8Array(total + sonicFrames.length * 2)
  let offset = 0
  sonicFrames.forEach((frame, index) => {
    out[offset] = frame.length >> 8
    out[offset + 1] = frame.length & 0xff
    offset += 2
    out.set(frame, offset)
    offset += frame.length
  })
  return out
})()

// DPLC and animation scripts are read from the disassembly source, which documents
// each entry with its label; the arrays keep the bytes the game actually reads.
const parseDplc = (asm: string) => {
  const entries: { label: string; tiles: { tiles: number; offset: number }[] }[] = []
  for (const line of asm.split("\n")) {
    const header = line.match(/^(SonPLC_\w+):\s*dplcHeader/)
    if (header) entries.push({ label: header[1]!, tiles: [] })
    const entry = line.match(/^\s*dplcEntry\s+(\w+),\s*(\S+)/)
    if (entry && entries.length) {
      const tiles = entry[1] === "$C" ? 12 : entry[1] === "$10" ? 16 : parseInt(entry[1]!, 10)
      const offset = parseInt(entry[2]!.replace("$", ""), 16)
      entries.at(-1)!.tiles.push({ tiles, offset })
    }
  }
  return entries
}
const dplcSource = text(readDisasm("_maps/Sonic - Dynamic Gfx Script.asm"))
const dplcEntries = parseDplc(dplcSource)
const dplcBytes: number[] = []
const dplcIndex: number[] = []
for (const entry of dplcEntries) {
  dplcIndex.push(dplcBytes.length)
  dplcBytes.push(entry.tiles.length)
  // Each entry is one big-endian word: ((tiles-1)&$F)<<12 | offset&$FFF (SonicDplcVer=1).
  for (const tile of entry.tiles) {
    const entryWord = (((tile.tiles - 1) & 0xf) << 12) | (tile.offset & 0xfff)
    dplcBytes.push(entryWord >> 8, entryWord & 0xff)
  }
}
assets.sonicDplc = new Uint8Array(dplcBytes)
assets.sonicDplcIndex = new Uint8Array(dplcIndex.flatMap((value) => [value >> 8, value & 0xff]))

// Animation scripts: frame interval byte followed by frame ids, with the
// control bytes $FF (end), $FE (back n) and $FD (change animation).
const animSource = text(readDisasm("_anim/Sonic.asm"))
const labelToId = new Map<string, number>()
animSource.split("\n").forEach((line, index, lines) => {
  const match = line.match(/^(id_\w+):\s*sonani\s+(\w+)/)
  if (match) labelToId.set(match[2]!, labelToId.size)
  void index
  void lines
})
const frameConstants = new Map<string, number>()
for (const line of animSource.split("\n")) {
  // Values are written either as $hex or as plain decimal.
  const match = line.match(/^(fr_\w+):\s*equ\s+(\$?)(\w+)/)
  if (match) frameConstants.set(match[1]!, parseInt(match[3]!, match[2] === "$" ? 16 : 10))
}
const animBytes: number[] = []
const animIndex: number[] = []
for (const [label, id] of labelToId) {
  animIndex.push(animBytes.length)
  const start = animSource.indexOf(label + ":")
  // The label line itself may carry the first dc.b (the frame interval), so keep it.
  const body = animSource.slice(start).split("\n")
  for (const [lineIndex, line] of body.entries()) {
    const code = line.replace(/;.*/, "")
    // The first line holds the label; strip it so only the dc.b payload remains.
    const payload = lineIndex === 0 ? code.replace(/^[^:]*:\s*(sonani\s+\w+)?\s*/, "") : code
    if (!payload.trim().startsWith("dc.b")) break
    for (const item of payload.replace("dc.b", "").split(",")) {
      const value = item.trim()
      if (!value) continue
      if (value.startsWith("$")) animBytes.push(parseInt(value.slice(1), 16))
      else if (value.startsWith("fr_")) animBytes.push(frameConstants.get(value) ?? 0)
      else if (value === "afEnd") animBytes.push(0xff)
      else if (value === "afBack") animBytes.push(0xfe)
      else if (value === "afChange") animBytes.push(0xfd)
      else if (value === "afReset") animBytes.push(0xfb)
      else if (/^\d+$/.test(value)) animBytes.push(Number(value))
    }
  }
  animBytes.push(0xff)
  void id
}
assets.sonicAnim = new Uint8Array(animBytes)
assets.sonicAnimIndex = new Uint8Array(animIndex.flatMap((value) => [value >> 8, value & 0xff]))

// ---------------------------------------------------------------------------
// Exact lookup tables from the ROM source
// ---------------------------------------------------------------------------
// Sine table: 320 words (one full circle plus a quarter, wrapping by 256).
const sineSource = text(readDisasm("_inc/Math.asm"))
const sineValues = sineSource
  .slice(sineSource.indexOf("Sine_Data:"))
  .split("\n")
  .filter((line) => line.trim().startsWith("dc.w"))
  .flatMap((line) =>
    line
      .replace(/;.*/, "")
      .replace("dc.w", "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => (item.startsWith("-") ? -parseInt(item.slice(2), 16) : parseInt(item.slice(1), 16))),
  )
const packSignedWords = (values: number[]) => {
  const out = new Uint8Array(values.length * 2)
  const view = new DataView(out.buffer)
  values.forEach((value, index) => view.setInt16(index * 2, value))
  return out
}
assets.sineTable = packSignedWords(sineValues.slice(0, 320))

// Angle_Data: 257 bytes of atan ratios for CalcAngle.
const angleSource = sineSource.slice(sineSource.indexOf("Angle_Data:"))
const angleValues = angleSource
  .split("\n")
  .filter((line) => line.trim().startsWith("dc.b"))
  .flatMap((line) =>
    line
      .replace(/;.*/, "")
      .replace("dc.b", "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => parseInt(item.replace("$", ""), 16)),
  )
assets.angleData = new Uint8Array(angleValues.slice(0, 257))

// ---------------------------------------------------------------------------
// Music: the SMPS source of GHZ and the driver/instrument tables it needs, kept
// as text. The synth in music.ts parses them at runtime, so the music is the
// real thing rather than a transcription.
// ---------------------------------------------------------------------------
const encodeText = (value: string) => new TextEncoder().encode(value)
assets.musicGhz = encodeText(text(readDisasm("sound/music/Mus81 - GHZ.asm")))
assets.musicDriver = encodeText(text(readDisasm("sound/z80.asm")))

const lines = Object.entries(assets).map(
  ([name, data]) => `export const ${name} = "${Buffer.from(data).toString("base64")}"`,
)
const header = `// Generated by extract.ts from the user's local Sonic 1 assets. Do not redistribute:
// this is ROM-derived data. Regenerate with: bun extract.ts <sonic-folder> <s1disasm-folder>\n`
writeFileSync(join(output, "assets.ts"), header + lines.join("\n") + "\n")
for (const [name, data] of Object.entries(assets)) console.log(name.padEnd(24), data.length)
