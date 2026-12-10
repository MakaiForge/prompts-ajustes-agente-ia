import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writeGlb } from "./gltf"
import { run } from "./vrm-info"
const write = (obj: unknown) => { const dir = mkdtempSync(join(tmpdir(), "vrm-")); const p = join(dir, "a.vrm"); writeFileSync(p, writeGlb(obj)); return p }
describe("vrm-info", () => {
  test("vrm 1.0", () => {
    const p = write({ asset: { version: "2.0" }, extensions: { VRMC_vrm: { specVersion: "1.0", meta: { name: "x", authors: ["me"] }, humanoid: { humanBones: { hips: {}, head: {} } }, expressions: { preset: { happy: {}, blink: {} } }, springBone: { springs: [{}, {}] }, lookAt: {} } } })
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, vrmVersion: "1.0", specVersion: "1.0" })
    expect(r.humanBones).toEqual(["hips", "head"])
    expect(r.expressions).toEqual(["happy", "blink"])
    expect(r.springBones).toBe(2)
    expect(r.lookAt).toBe(true)
  })
  test("vrm 0.x", () => {
    const p = write({ extensions: { VRM: { exporterVersion: "0.99", meta: { title: "t" }, humanoid: { humanBones: [{ bone: "hips" }, { bone: "head" }] }, blendShapeMaster: { blendShapeGroups: [{ presetName: "joy" }] }, secondaryAnimation: { boneGroups: [{}] } } } })
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, vrmVersion: "0.x" })
    expect(r.humanBones).toEqual(["hips", "head"])
  })
  test("nao vrm", () => {
    const p = write({ asset: { version: "2.0" } })
    expect(run({ path: p }).ok).toBe(false)
  })
})
