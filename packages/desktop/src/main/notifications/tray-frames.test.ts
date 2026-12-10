import { describe, expect, test } from "bun:test"
import { frameFileName, orderedFrames } from "./tray-frames"

describe("tray animation frames", () => {
  test("names are zero padded so they sort in draw order", () => {
    expect(frameFileName(0)).toBe("frame-00.png")
    expect(frameFileName(12)).toBe("frame-12.png")
    expect([frameFileName(2), frameFileName(10)].sort()).toEqual(["frame-02.png", "frame-10.png"])
  })

  test("only the consecutive frames from zero are kept", () => {
    expect(orderedFrames(["frame-00.png", "frame-01.png", "frame-02.png"])).toEqual([
      "frame-00.png",
      "frame-01.png",
      "frame-02.png",
    ])
  })

  test("a gap stops the animation at the last full frame", () => {
    expect(orderedFrames(["frame-00.png", "frame-02.png"])).toEqual(["frame-00.png"])
  })

  test("no frames means no animation", () => {
    expect(orderedFrames([])).toEqual([])
  })
})
