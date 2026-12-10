import * as assets from "./data/assets"
import { bytes } from "./bin"
const art = bytes(assets.sonicArt)
// Print the first few tiles as 8x8 nibble grids.
for (const t of [0, 3, 8, 11]) {
  console.log("tile", t)
  const base = t * 32
  for (let y = 0; y < 8; y++) {
    let row = ""
    for (let x = 0; x < 8; x++) {
      const b = art[base + y * 4 + (x >> 1)]!
      row += (x & 1 ? b & 15 : b >> 4).toString(16)
    }
    console.log("  " + row)
  }
}
