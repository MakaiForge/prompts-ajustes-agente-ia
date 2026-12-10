import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writeGlb } from "./gltf"
import { run } from "./vrm-validate"
const write = (obj: unknown) => { const dir = mkdtempSync(join(tmpdir(), "vrv-")); const p = join(dir, "a.vrm"); writeFileSync(p, writeGlb(obj)); return p }
const full = (bones: Record<string, object>, extra: object = {}) => ({ specVersion: "1.0", meta: { name: "x", authors: ["me"], licenseUrl: "https://x", avatarPermission: "everyone" }, humanoid: { humanBones: bones }, ...extra })
const req = { hips: {}, spine: {}, head: {}, leftUpperLeg: {}, leftLowerLeg: {}, leftFoot: {}, rightUpperLeg: {}, rightLowerLeg: {}, rightFoot: {} }
describe("vrm-validate", () => {
  test("vrm valido", () => {
    const p = write({ asset: { version: "2.0" }, extensions: { VRMC_vrm: full(req) } })
    const r = run({ path: p })
    expect(r).toMatchObject({ ok: true, valid: true, missingBones: [], unknownBones: [] })
  })
  test("bones obrigatorios faltando", () => {
    const p = write({ extensions: { VRMC_vrm: full({ hips: {}, head: {} }) } })
    const r = run({ path: p })
    expect(r.valid).toBe(false)
    expect(r.missingBones).toContain("spine")
  })
  test("bone desconhecido", () => {
    const p = write({ extensions: { VRMC_vrm: full({ ...req, tail: {} }) } })
    expect(run({ path: p }).unknownBones).toEqual(["tail"])
  })
  test("schema invalido (sem meta)", () => {
    const p = write({ extensions: { VRMC_vrm: { specVersion: "1.0", humanoid: { humanBones: req } } } })
    const r = run({ path: p })
    expect(r.valid).toBe(false)
    expect(r.issues!.some((i) => i.path.includes("meta"))).toBe(true)
  })
  test("nao vrm", () => {
    const p = write({ asset: { version: "2.0" } })
    expect(run({ path: p }).ok).toBe(false)
  })
})
