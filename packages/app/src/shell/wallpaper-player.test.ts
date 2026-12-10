import { describe, expect, test } from "bun:test"
import { isAnimatedWallpaper } from "./wallpaper-player"

describe("isAnimatedWallpaper", () => {
  test("gif, apng and webp animate", () => {
    expect(["a.gif", "b.apng", "c.webp", "D.GIF"].every(isAnimatedWallpaper)).toBe(true)
  })

  test("still photo formats do not", () => {
    expect(["a.png", "b.jpg", "c.jpeg", "d.bmp"].some(isAnimatedWallpaper)).toBe(false)
  })
})
