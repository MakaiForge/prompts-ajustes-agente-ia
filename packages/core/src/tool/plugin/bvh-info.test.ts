import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "./bvh-info"
const bvh = [
  "HIERARCHY", "ROOT Hips", "{", "  OFFSET 0 0 0", "  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation",
  "  JOINT LeftUpLeg", "  {", "    OFFSET 1 0 0", "    CHANNELS 3 Zrotation Xrotation Yrotation", "  }", "}",
  "MOTION", "Frames: 3", "Frame Time: 0.033333", "0 0 0 0 0 0 0 0 0", "1 1 1 0 0 0 0 0 0", "2 2 2 0 0 0 0 0 0",
].join("\n")
describe("bvh-info", () => {
  test("juntas, canais, frames, fps", () => {
    const dir = mkdtempSync(join(tmpdir(), "bvh-")); const p = join(dir, "a.bvh"); writeFileSync(p, bvh)
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, joints: 2, channels: 9, frames: 3, roots: ["Hips"] })
    expect(r.fps).toBeCloseTo(30, 0)
    expect(r.durationSeconds).toBeCloseTo(0.067, 2)
  })
  test("arquivo inexistente", () => {
    expect(run({ path: "/nope/a.bvh" }).ok).toBe(false)
  })
})
