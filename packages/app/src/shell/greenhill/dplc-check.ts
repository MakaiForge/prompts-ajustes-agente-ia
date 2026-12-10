import * as assets from "./data/assets"
import { bytes, word } from "./bin"
import { parseDplc, parseMapping } from "./sprite"

const dplc = bytes(assets.sonicDplc)
const dplcIndex = bytes(assets.sonicDplcIndex)
const frameData = bytes(assets.sonicFrames)
const records: Uint8Array[] = []
let o = 0
while (o + 1 < frameData.length) {
  const len = (frameData[o]! << 8) | frameData[o + 1]!
  o += 2
  if (len === 0 || o + len > frameData.length) break
  records.push(frameData.subarray(o, o + len))
  o += len
}
for (const f of [1, 2, 5, 0x2a]) {
  const frame = parseDplc(dplc.subarray(word(dplcIndex, f)))
  let dest = 0
  const entries = frame.tiles.map((t) => { const e = { start: dest, artOffset: t.tile, count: t.count }; dest += t.count; return e })
  const pieces = parseMapping(records[f] ?? new Uint8Array())
  const used = new Set<number>()
  for (const p of pieces) for (let r = 0; r < p.height; r++) for (let c = 0; c < p.width; c++) used.add(p.tile + r * p.width + c)
  const mapped = [...used].sort((a,b)=>a-b).map((t) => {
    const e = entries.find((en) => t >= en.start && t < en.start + en.count)
    return e ? e.artOffset + (t - e.start) : -1
  })
  console.log("frame", f, "tiles", [...used].sort((a,b)=>a-b).slice(0,10).join(","), "-> art", mapped.slice(0,10).join(","), "max art", Math.max(...mapped))
}
