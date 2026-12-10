// Draws the world into a transparent RGBA framebuffer: the GHZ1 foreground
// plane, then Sonic. Everything is pixel-exact and leaves index 0 transparent,
// so the result composites over the app UI.
//
// Tiles are 8x8, 4-bit pixels packed two per byte (high nibble first), as the
// Nemesis decoder produces them. Sonic's mappings number tiles from the start
// of his loaded art (VRAM $780), so the tile number indexes sonicArt directly.
import { blocks, level, levelPalette, sonicPaletteColors, tiles, blockAt } from "./level"
import * as assets from "./data/assets"
import { bytes, word } from "./bin"
import { parseDplc, parseMapping, type SpritePiece } from "./sprite"
import { pixelX, pixelY, type PlayerState } from "./physics"
import type { World } from "./world"

export type Framebuffer = { width: number; height: number; rgba: Uint8Array }

const sonicArt = bytes(assets.sonicArt)

/** Sonic's mappings, one record per frame, from the length-prefixed blob. */
const sonicFrameRecords: Uint8Array[] = (() => {
  const data = bytes(assets.sonicFrames)
  const records: Uint8Array[] = []
  let offset = 0
  while (offset + 1 < data.length) {
    const length = (data[offset]! << 8) | data[offset + 1]!
    offset += 2
    if (length === 0 || offset + length > data.length) break
    records.push(data.subarray(offset, offset + length))
    offset += length
  }
  return records
})()

/** Mega Drive palette word to [r, g, b]. */
function rgb(word: number): [number, number, number] {
  return [
    Math.round((((word >> 1) & 7) * 255) / 7),
    Math.round((((word >> 5) & 7) * 255) / 7),
    Math.round((((word >> 9) & 7) * 255) / 7),
  ]
}

const levelLines = [levelPalette.slice(0, 16), levelPalette.slice(16, 32), levelPalette.slice(32, 48)].map((line) =>
  line.map(rgb),
)
const sonicLine = (sonicPaletteColors.length >= 32 ? sonicPaletteColors.slice(16, 32) : sonicPaletteColors).map(rgb)

export function createFramebuffer(width: number, height: number): Framebuffer {
  return { width, height, rgba: new Uint8Array(width * height * 4) }
}

export function clear(fb: Framebuffer) {
  fb.rgba.fill(0)
}

function plot(fb: Framebuffer, x: number, y: number, color: [number, number, number]) {
  if (x < 0 || y < 0 || x >= fb.width || y >= fb.height) return
  const o = (y * fb.width + x) * 4
  fb.rgba[o] = color[0]
  fb.rgba[o + 1] = color[1]
  fb.rgba[o + 2] = color[2]
  fb.rgba[o + 3] = 255
}

/**
 * Draws one 8x8 tile from a packed-nibble art buffer.
 * destX/destY is the top-left corner; xflip/yflip mirror the whole tile.
 */
function drawTile(
  fb: Framebuffer,
  art: Uint8Array,
  tile: number,
  destX: number,
  destY: number,
  palette: [number, number, number][],
  xflip: boolean,
  yflip: boolean,
) {
  if (tile < 0 || (tile + 1) * 32 > art.length) return
  const base = tile * 32
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sx = xflip ? 7 - x : x
      const sy = yflip ? 7 - y : y
      const byte = art[base + sy * 4 + (sx >> 1)]!
      const colorIndex = sx & 1 ? byte & 15 : byte >> 4
      if (colorIndex === 0) continue
      const color = palette[colorIndex]
      if (!color) continue
      plot(fb, destX + x, destY + y, color)
    }
  }
}

/** Draws the visible part of the GHZ1 foreground plane for the camera. */
export function drawLevel(fb: Framebuffer, cameraX: number, cameraY: number) {
  const firstBlockX = Math.floor(cameraX / 16)
  const firstBlockY = Math.floor(cameraY / 16)
  const lastBlockX = Math.floor((cameraX + fb.width) / 16)
  const lastBlockY = Math.floor((cameraY + fb.height) / 16)

  for (let by = firstBlockY; by <= lastBlockY; by++) {
    for (let bx = firstBlockX; bx <= lastBlockX; bx++) {
      const worldX = bx * 16
      const worldY = by * 16
      if (bx < 0 || by < 0 || bx >= level.width * 16 || by >= level.height * 16) continue
      const block = blockAt(worldX, worldY)
      const id = block & 0x3ff
      const blockXflip = (block & 0x800) !== 0
      const blockYflip = (block & 0x1000) !== 0
      const paletteLine = levelLines[(block >> 13) & 3] ?? levelLines[1]!
      const screenX = worldX - cameraX
      const screenY = worldY - cameraY
      for (let q = 0; q < 4; q++) {
        const ref = blocks[id * 4 + q]!
        const tile = ref & 0x7ff
        const tileXFlip = (ref & 0x800) !== 0
        const tileYFlip = (ref & 0x1000) !== 0
        const dx = screenX + (q % 2) * 8
        const dy = screenY + Math.floor(q / 2) * 8
        drawTile(fb, tiles, tile, dx, dy, paletteLine, blockXflip !== tileXFlip, blockYflip !== tileYFlip)
      }
    }
  }
}

const sonicDplc = bytes(assets.sonicDplc)
const sonicDplcIndex = bytes(assets.sonicDplcIndex)

/**
 * Maps the VRAM tile numbers of one frame to offsets in the loaded art: the
 * DPLC script lists, in order, the source tiles copied into each VRAM tile
 * starting at the object's base tile ($780 for Sonic).
 */
function dplcTileMap(frame: number): Map<number, number> {
  const map = new Map<number, number>()
  const frameDplc = parseDplc(sonicDplc.subarray(word(sonicDplcIndex, frame)))
  let dest = 0
  for (const entry of frameDplc.tiles) {
    for (let index = 0; index < entry.count; index++) map.set(dest + index, entry.tile + index)
    dest += entry.count
  }
  return map
}

/** Draws Sonic using his animation frame's mappings, centred on his position. */
export function drawSonic(fb: Framebuffer, player: PlayerState, cameraX: number, cameraY: number) {
  const record = sonicFrameRecords[player.frame]
  if (!record) return
  const pieces: SpritePiece[] = parseMapping(record)
  const tileMap = dplcTileMap(player.frame)
  const originX = pixelX(player) - cameraX
  const originY = pixelY(player) - cameraY
  const spriteXFlip = (player.renderFlags & 1) !== 0
  const spriteYFlip = (player.renderFlags & 2) !== 0

  for (const piece of pieces) {
    for (let row = 0; row < piece.height; row++) {
      for (let col = 0; col < piece.width; col++) {
        // The Mega Drive VDP fetches a sprite's tiles column by column.
        const vramTile = piece.tile + col * piece.height + row
        const artTile = tileMap.get(vramTile)
        if (artTile === undefined) continue
        let destX = originX + piece.x + col * 8
        let destY = originY + piece.y + row * 8
        if (spriteXFlip) destX = originX - piece.x - (piece.width * 8) + (piece.width - 1 - col) * 8
        if (spriteYFlip) destY = originY - piece.y - (piece.height * 8) + (piece.height - 1 - row) * 8
        drawTile(
          fb,
          sonicArt,
          artTile,
          destX,
          destY,
          sonicLine,
          piece.xflip !== spriteXFlip,
          piece.yflip !== spriteYFlip,
        )
      }
    }
  }
}

/** The Mega Drive's visible screen height; the camera framing assumes it. */
export const nativeHeight = 224

/**
 * Draws one full frame: level under Sonic, both following the camera.
 *
 * The camera is framed for the 320x224 Mega Drive screen, so the 224px-tall
 * view is anchored to the bottom of the (usually taller) window: the ground
 * line ends up at the bottom edge, near the app's input box, and the space
 * above stays transparent over the interface.
 */
export function render(world: World, fb: Framebuffer) {
  clear(fb)
  const offsetY = Math.max(0, fb.height - nativeHeight)
  const cameraY = world.camera.y - offsetY
  drawLevel(fb, world.camera.x, cameraY)
  drawSonic(fb, world.player, world.camera.x, cameraY)
}
