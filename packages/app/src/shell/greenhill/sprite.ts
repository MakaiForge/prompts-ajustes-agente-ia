// Sonic's sprite: art, frame mappings, dynamic pattern loading, and the animation
// script, all extracted from the user's local Sonic 1 data.

/** One 8x8 piece of a sprite frame: where it goes and which VRAM tile it shows. */
export type SpritePiece = {
  /** Position of the piece's top-left corner relative to the sprite origin. */
  x: number
  y: number
  /** Size in tiles, 1 to 4 each. */
  width: number
  height: number
  /** Tile number in the loaded art. */
  tile: number
  xflip: boolean
  yflip: boolean
  palette: number
  priority: boolean
}

/**
 * Parses one Sonic 1 sprite mapping record (as in _maps/Sonic.asm, with
 * SonicMappingsVer=1): a byte of piece count, then five bytes per piece:
 *   Y offset, size, (flags + tile) high byte, tile low byte, X offset.
 * Offsets are signed and the origin is Sonic's centre.
 */
export function parseMapping(record: Uint8Array): SpritePiece[] {
  const pieces: SpritePiece[] = []
  if (record.length === 0) return pieces
  let count = record[0]!
  if (count === 0) count = 256
  let offset = 1
  for (let index = 0; index < count && offset + 4 < record.length; index++) {
    const y = (record[offset]! << 24) >> 24
    const size = record[offset + 1]!
    const tileAndFlags = ((record[offset + 2]! << 8) | record[offset + 3]!) & 0xffff
    const x = (record[offset + 4]! << 24) >> 24
    offset += 5
    pieces.push({
      x,
      y,
      width: ((size >> 2) & 3) + 1,
      height: (size & 3) + 1,
      tile: tileAndFlags & 0x7ff,
      xflip: (tileAndFlags & 0x800) !== 0,
      yflip: (tileAndFlags & 0x1000) !== 0,
      palette: (tileAndFlags >> 13) & 3,
      priority: (tileAndFlags & 0x8000) !== 0,
    })
  }
  return pieces
}

/** A DPLC entry list: the tiles each frame of the animation loads, in order. */
export type DplcFrame = { tiles: { count: number; tile: number }[] }

/**
 * Parses a DPLC record (as in _maps/Sonic - Dynamic Gfx Script.asm, with
 * SonicDplcVer=1): a byte of entry count, then one big-endian word per entry,
 * ((tiles-1) & $F) << 12 | (tile & $FFF).
 */
export function parseDplc(record: Uint8Array): DplcFrame {
  const tiles: { count: number; tile: number }[] = []
  if (record.length === 0) return { tiles }
  let count = record[0]!
  if (count === 0) count = 256
  for (let index = 0; index < count && index * 2 + 2 < record.length; index++) {
    const entry = (record[index * 2 + 1]! << 8) | record[index * 2 + 2]!
    tiles.push({ count: ((entry >> 12) & 0xf) + 1, tile: entry & 0xfff })
  }
  return { tiles }
}
