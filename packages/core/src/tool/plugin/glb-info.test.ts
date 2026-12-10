import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writeGlb } from "./gltf"
import { run } from "./glb-info"
describe("glb-info", () => {
  test("le glb com contagens", () => {
    const dir = mkdtempSync(join(tmpdir(), "glb-"))
    const p = join(dir, "a.glb")
    writeFileSync(p, writeGlb({ asset: { version: "2.0", generator: "test" }, nodes: [{}, {}], meshes: [{}], materials: [{}], extensionsUsed: ["VRMC_vrm"] }))
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, version: 2, generator: "test", assetVersion: "2.0" })
    expect(r.counts).toMatchObject({ nodes: 2, meshes: 1, materials: 1 })
    expect(r.extensionsUsed).toEqual(["VRMC_vrm"])
  })
  test("arquivo inexistente retorna erro", () => {
    expect(run({ path: "/nope/x.glb" }).ok).toBe(false)
  })
  test("arquivo nao-glb retorna erro", () => {
    const dir = mkdtempSync(join(tmpdir(), "glb-"))
    const p = join(dir, "b.glb"); writeFileSync(p, "not a glb at all")
    expect(run({ path: p }).ok).toBe(false)
  })
})
