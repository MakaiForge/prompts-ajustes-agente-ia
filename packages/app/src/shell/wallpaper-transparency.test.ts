import { afterEach, describe, expect, test } from "bun:test"
import type { Platform } from "@/runtime/platform/platform"
import { nextWallpaper } from "./wallpaper"

const root = document.documentElement

afterEach(() => {
  delete root.dataset.makaiWallpaperActive
  delete root.dataset.makaiWallpaper
  localStorage.clear()
})

// The surface transparency remap in wallpaper.css is keyed on data-makai-wallpaper-active. An animated
// photo goes to the canvas instead of the CSS background, and it must keep the remap on: otherwise
// applying an animated photo silently turns every surface back to fully opaque.
describe("animated wallpaper keeps the transparency remap active", () => {
  test("a rotated animated photo sets data-makai-wallpaper-active", async () => {
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00])
    const platform = {
      nextWallpaper: async () => ({ data: gif.buffer, name: "photo.gif" }),
    } as unknown as Platform

    await nextWallpaper(platform)

    expect(root.dataset.makaiWallpaperActive).toBeDefined()
  })
})
