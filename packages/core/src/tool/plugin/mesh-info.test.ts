import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "./mesh-info"
const write = (name: string, data: string | Buffer) => { const dir = mkdtempSync(join(tmpdir(), "mesh-")); const p = join(dir, name); writeFileSync(p, data); return p }
describe("mesh-info", () => {
  test("obj", () => {
    const p = write("a.obj", "o A\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvn 0 0 1\nvt 0 0\nf 1 2 3")
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, format: "obj", vertices: 3, faces: 1, hasNormals: true, hasUVs: true, objects: 1 })
    expect(r.bounds).toEqual({ min: [0, 0, 0], max: [1, 1, 0] })
  })
  test("ply ascii", () => {
    const p = write("a.ply", "ply\nformat ascii 1.0\nelement vertex 8\nproperty float x\nproperty float nx\nelement face 6\nend_header\n...")
    expect(run({ path: p })).toMatchObject({ ok: true, format: "ply", vertices: 8, faces: 6, hasNormals: true })
  })
  test("stl binario", () => {
    const buf = Buffer.alloc(84 + 50)
    buf.writeUInt32LE(1, 80)
    const p = write("a.stl", buf)
    expect(run({ path: p })).toMatchObject({ ok: true, format: "stl-binary", faces: 1, vertices: 3 })
  })
  test("extensao nao suportada", () => {
    const p = write("a.xyz", "x")
    expect(run({ path: p }).ok).toBe(false)
  })
})
