// Level data and the Sonic 1 collision pipeline, ported from the s1disasm sources.
//
// The Mega Drive stores the level in four layers of increasing size:
//   8x8 tiles -> 16x16 blocks -> 256x256 chunks -> the layout grid of chunks.
// Collision is looked up per 16x16 block through the level's collision index,
// which points at a heightmap inside the shared collision arrays.
import * as assets from "./data/assets"
import { bytes, word } from "./bin"

export const TILE = 8
export const BLOCK = 16
export const CHUNK = 256

/** 8x8 tiles as Mega Drive planar 4bpp (32 bytes each), indexes into the palette. */
export const tiles: Uint8Array = bytes(assets.ghz8x8)
export const tilesSecond: Uint8Array = bytes(assets.ghz8x8Second)
/** First tile of the secondary art in VRAM, as the Pattern Load Cue sets it ($1CD). */
export const secondArtBase = 0x1cd
/** One word per 16x16 block: four 8x8 tile numbers with their palette/flip flags. */
export const blocks: Uint16Array = (() => {
  const data = bytes(assets.ghz16x16)
  const words = new Uint16Array(data.length / 2)
  for (let index = 0; index < words.length; index++) words[index] = word(data, index)
  return words
})()
/** 256x256 chunk mappings: per chunk, 256 words of 16x16 block references. */
export const chunks: Uint8Array = bytes(assets.ghzChunks)
export const layoutData: Uint8Array = bytes(assets.ghz1Layout)
export const backgroundLayoutData: Uint8Array = bytes(assets.ghzBgLayout)
export const palette: Uint8Array = bytes(assets.ghzPalette)
export const sonicPalette: Uint8Array = bytes(assets.sonicPalette)
export const collisionIndexData: Uint8Array = bytes(assets.collisionIndex)
export const collisionArray: Uint8Array = bytes(assets.collisionArray)
export const collisionArrayRotated: Uint8Array = bytes(assets.collisionArrayRotated)
export const angleMapData: Uint8Array = bytes(assets.angleMap)
export const startPosData: Uint8Array = bytes(assets.startPos)
export const objectPositionsData: Uint8Array = bytes(assets.objectPositions)

/** One layout plane in RAM form: rows of chunks, `width` columns, stride `layoutRow` bytes. */
export type Layout = {
  /** Number of usable chunk columns and rows. */
  width: number
  height: number
  /** Bytes between the start of consecutive rows of the same plane ($80 in RAM). */
  stride: number
  /** Chunk numbers, row after row. */
  chunks: Uint8Array
}

/** Distance between two rows of the same plane in the level layout RAM ($80). */
export const layoutRow = 0x80

// LevelLayoutLoad copies width+1 bytes per row (the stored sizes are dbf counters)
// into rows `layoutRow` bytes apart. The FG and BG planes are the two halves of the
// interlaced buffer, each plane loaded from its own file.
export function parseLayout(data: Uint8Array): Layout {
  const width = data[0]! + 1
  const height = data[1]! + 1
  const chunks = new Uint8Array(height * layoutRow)
  for (let row = 0; row < height; row++) {
    chunks.set(data.subarray(2 + row * width, 2 + row * width + width), row * layoutRow)
  }
  return { width, height, stride: layoutRow, chunks }
}

export const level: Layout = parseLayout(layoutData)
export const background: Layout = parseLayout(backgroundLayoutData)

/** Mega Drive palette word to CSS color: 0000 BBB0 GGG0 RRR0. */
export function paletteColor(word: number, alpha = 1) {
  const r = ((word >> 1) & 7) * 255 / 7
  const g = ((word >> 5) & 7) * 255 / 7
  const b = ((word >> 9) & 7) * 255 / 7
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`
}

export function readPalette(data: Uint8Array): number[] {
  const words: number[] = []
  for (let index = 0; index < data.length / 2; index++) words.push(word(data, index))
  return words
}

export const levelPalette = readPalette(palette)
export const sonicPaletteColors = readPalette(sonicPalette)

export const spawn = { x: word(startPosData, 0), y: word(startPosData, 1) }

export type PlacedObject = { x: number; y: number; id: number; subtype: number }
/** Object placements, six bytes each: X, Y, id + flags, subtype (from objpos/ghz1.bin). */
export const placedObjects: PlacedObject[] = (() => {
  const list: PlacedObject[] = []
  for (let offset = 0; offset + 5 < objectPositionsData.length; offset += 6) {
    const x = (objectPositionsData[offset]! << 8) | objectPositionsData[offset + 1]!
    const y = (objectPositionsData[offset + 2]! << 8) | objectPositionsData[offset + 3]!
    list.push({ x, y, id: objectPositionsData[offset + 4]! & 0x7f, subtype: objectPositionsData[offset + 5]! })
  }
  return list
})()

// ---------------------------------------------------------------------------
// Collision
// ---------------------------------------------------------------------------

/**
 * The 16x16 block reference at a pixel position: the chunk number at that spot in
 * the layout, then the block inside the chunk's 16x16 grid. Mirrors FindNearestTile.
 */
export function blockAt(x: number, y: number): number {
  // FindNearestTile: the layout row is (y >> 8) & 7 and the column is (x >> 8) & $7F.
  const chunkX = (x >> 8) & 0x7f
  const chunkY = (y >> 8) & 7
  const chunk = level.chunks[chunkY * level.stride + chunkX]
  if (!chunk) return 0
  // Chunks $80 and up are loop tiles: the game uses (chunk & $7F) + 1, remapping $28 to $51.
  let base: number
  if (chunk >= 0x80) {
    let id = (chunk & 0x7f) + 1
    if (id === 0x29) id = 0x51
    base = id - 1
  } else {
    base = chunk - 1
  }
  // GetBlockData adds (y & $F0) * 2 + (x >> 3 & $1E) bytes to the chunk's base address,
  // i.e. word index (y >> 4) * 16 + (x >> 4) inside the chunk's 16x16 block grid.
  // The 68000 reads each mapping word big-endian.
  const index = base * 256 + ((y >> 4) & 15) * 16 + ((x >> 4) & 15)
  return ((chunks[index * 2]! << 8) | chunks[index * 2 + 1]!) & 0xffff
}

/** Solidness, flips and id of a chunk-level block word (FindFloor's view of it). */
export function blockFlags(reference: number) {
  return {
    /** Bit 13 is the top-solid flag (it doubles as palette bit 0 on hardware). */
    solidTop: (reference & 0x2000) !== 0,
    xflip: (reference & 0x800) !== 0,
    yflip: (reference & 0x1000) !== 0,
    palette: (reference >> 13) & 3,
    id: reference & 0x3ff,
  }
}

/** Heightmap index of a 16x16 block, from the level's collision index table. */
export function collisionIndexAt(blockId: number): number {
  return collisionIndexData[blockId] ?? 0
}

/** Height of the floor at pixel x inside a block whose heightmap is `heightmapId`. */
export function heightAt(heightmapId: number, x: number): number {
  const value = collisionArray[heightmapId * 16 + (x & 15)]
  if (value === undefined) return 0
  return value > 127 ? value - 256 : value
}

export function angleAt(heightmapId: number): number {
  return angleMapData[heightmapId] ?? 0
}
