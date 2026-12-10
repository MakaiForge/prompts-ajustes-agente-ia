import { describe, expect, test } from "bun:test"
import { sweep } from "./quality"

describe("greenhill quality sweep", () => {
  test("360 scripted frames keep every invariant and keep drawing", () => {
    const report = sweep(360)
    expect(report.issues).toEqual([])
    expect(report.drawnFrames).toBe(360)
    expect(report.opaquePixels).toBeGreaterThan(360 * 1000)
    // Walking, jumping and idling reach more than one animation.
    expect(report.animations.length).toBeGreaterThan(1)
  })
})
