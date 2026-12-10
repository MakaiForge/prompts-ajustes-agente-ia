// Loads the exact lookup tables extracted from the disassembly into the
// modules that need them (Sine_Data for CalcSine, Angle_Data for CalcAngle).
// Calling it more than once is harmless.
import * as assets from "./data/assets"
import { bytes } from "./bin"
import { setSineTable } from "./sine"
import { setAngleTable } from "./physics"

let loaded = false

export function loadTables() {
  if (loaded) return
  const sineBytes = bytes(assets.sineTable)
  const sine = new Int16Array(sineBytes.length / 2)
  for (let index = 0; index < sine.length; index++) {
    const value = (sineBytes[index * 2]! << 8) | sineBytes[index * 2 + 1]!
    sine[index] = value >= 0x8000 ? value - 0x10000 : value
  }
  setSineTable(sine)
  setAngleTable(bytes(assets.angleData))
  loaded = true
}
