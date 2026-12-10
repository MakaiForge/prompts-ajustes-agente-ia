import { writeFileSync } from "node:fs"
import { level, tiles, blocks, chunks, levelPalette } from "./level"
import { encodePng } from "./png"

// Crop to the viewport around the spawn so the result is readable at native size.
const view = { x: 0, y: 640, width: 1024, height: 640 }
const width = view.width
const height = view.height
const rgba = new Uint8Array(width * height * 4)

const color = (word: number) => {
  const r = Math.round((((word >> 1) & 7) * 255) / 7)
  const g = Math.round((((word >> 5) & 7) * 255) / 7)
  const b = Math.round((((word >> 9) & 7) * 255) / 7)
  return [r, g, b, 255]
}
// The level palette file holds 3 lines of 16 colours; the FG plane uses line 1 here.
// A block's palette bits select among them, wrapping to the FG line.
const lines = [levelPalette.slice(0, 16), levelPalette.slice(16, 32), levelPalette.slice(32, 48)]

const plot = (x: number, y: number, colorIndex: number, paletteLine: number) => {
  x -= view.x
  y -= view.y
  if (x < 0 || y < 0 || x >= width || y >= height) return
  const line = lines[paletteLine % lines.length] ?? lines[1]!
  const c = color(line[colorIndex & 15] ?? 0)
  const o = (y * width + x) * 4
  rgba[o] = c[0]!
  rgba[o + 1] = c[1]!
  rgba[o + 2] = c[2]!
  rgba[o + 3] = 255
}

for (let cy = 0; cy < level.height; cy++) {
  for (let cx = 0; cx < level.width; cx++) {
    const chunk = level.chunks[cy * level.stride + cx]
    if (!chunk) continue
    for (let by = 0; by < 16; by++) {
      for (let bx = 0; bx < 16; bx++) {
        const index = (chunk - 1) * 256 + by * 16 + bx
        const block = chunks[index * 2]! | (chunks[index * 2 + 1]! << 8)
        const id = block & 0x3ff
        const xflip = (block & 0x800) !== 0
        const yflip = (block & 0x1000) !== 0
        const paletteLine = (block >> 13) & 3
        if (id * 4 + 3 >= blocks.length) continue
        for (let q = 0; q < 4; q++) {
          // Each 16x16 block is four words: tile index in bits 0-10, xflip $800,
          // yflip $1000, palette line in bits 13-14, priority $8000.
          const tileRef = blocks[id * 4 + q]!
          const tile = tileRef & 0x7ff
          const tileXFlip = (tileRef & 0x800) !== 0
          const tileYFlip = (tileRef & 0x1000) !== 0
          const px = cx * 256 + bx * 16 + (q % 2) * 8
          const py = cy * 256 + by * 16 + Math.floor(q / 2) * 8
          for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
              const sx = tileXFlip ? 7 - x : x
              const sy = tileYFlip ? 7 - y : y
              // Nemesis output is a 4-bit pixel stream packed two pixels per byte,
              // high nibble first.
              const byte = tiles[tile * 32 + sy * 4 + (sx >> 1)]!
              const colorIndex = sx & 1 ? byte & 15 : byte >> 4
              if (colorIndex === 0) continue
              plot(px + (xflip ? 7 - x : x), py + (yflip ? 7 - y : y), colorIndex, paletteLine)
            }
          }
        }
      }
    }
  }
}

writeFileSync("/tmp/makai/ghz-render.png", encodePng(rgba, width, height))
console.log("wrote /tmp/makai/ghz-render.png", width, "x", height)
