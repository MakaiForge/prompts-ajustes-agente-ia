import { describe, expect, test } from "bun:test"
import { run } from "./blendshape-map"
describe("blendshape-map", () => {
  test("arkit jawOpen vira aa", () => {
    const r = run({ action: "map", source: "arkit", names: ["jawOpen"] })
    expect(r.mappings).toContainEqual({ source: "jawOpen", vrm: "aa", weight: 1 })
  })
  test("mediapipe resolvido via arkit", () => {
    const r = run({ action: "map", source: "mediapipe", names: ["eyeBlinkLeft"] })
    expect(r.mappings).toContainEqual({ source: "eyeBlinkLeft", vrm: "blinkLeft", weight: 1 })
  })
  test("nao mapeado", () => {
    expect(run({ action: "map", names: ["noseSneer"] }).unmapped).toEqual(["noseSneer"])
  })
  test("alvos vrm", () => {
    expect(run({ action: "toVrm" }).targets).toContain("aa")
  })
  test("reverso blink", () => {
    const r = run({ action: "toArkit", names: ["blinkLeft"] })
    expect(r.mappings!.map((m) => m.source)).toContain("eyeBlinkLeft")
  })
})
