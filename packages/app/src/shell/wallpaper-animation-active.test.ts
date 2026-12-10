import { describe, expect, test } from "bun:test"
import { nextWallpaper, wallpaper } from "./wallpaper"

// A photo drawn on the animation canvas is still a wallpaper: the transparency remap in
// wallpaper.css is gated on data-makai-wallpaper-active, so it must be set for animated photos too.
// (It was only set by applyDom's still-photo branch, so rotating into an animated photo dropped it
// and every surface went opaque.)
describe("wallpaper active attribute with an animated photo", () => {
  test("rotating into an animated photo keeps data-makai-wallpaper-active", async () => {
    const platform = {
      nextWallpaper: async () => ({ name: "loop.gif", data: new Uint8Array([0x47, 0x49, 0x46, 0x38]).buffer }),
      wallpaperSettings: async () => ({ folders: ["/tmp/photos"], intervalMinutes: 2 }),
    }

    await nextWallpaper(platform as never)

    expect(wallpaper()).toBeString()
    expect(document.documentElement.dataset.makaiWallpaperActive).toBeDefined()
  })
})
