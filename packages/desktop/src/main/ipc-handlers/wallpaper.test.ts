import { describe, expect, test } from "bun:test"
import { collectWallpapers, decodeWallpaperCache, encodeWallpaperCache, isAnimated, pickWallpaper } from "./wallpaper-order"

const entries = [
  { folder: "/a", name: "zebra.png" },
  { folder: "/b", name: "ball.gif" },
  { folder: "/a", name: "apple.webp" },
  { folder: "/b", name: "mango.jpg" },
]

describe("wallpaper rotation order", () => {
  test("name walks the sorted list and wraps with the cursor", () => {
    const cursor = { index: 0 }
    expect(pickWallpaper(entries, "name", cursor).name).toBe("apple.webp")
    expect(pickWallpaper(entries, "name", cursor).name).toBe("ball.gif")
    expect(pickWallpaper(entries, "name", cursor).name).toBe("mango.jpg")
    expect(pickWallpaper(entries, "name", cursor).name).toBe("zebra.png")
    expect(pickWallpaper(entries, "name", cursor).name).toBe("apple.webp")
  })

  test("animated-first rotates only the animated files, in name order", () => {
    const cursor = { index: 0 }
    expect(pickWallpaper(entries, "animated-first", cursor).name).toBe("apple.webp")
    expect(pickWallpaper(entries, "animated-first", cursor).name).toBe("ball.gif")
    expect(pickWallpaper(entries, "animated-first", cursor).name).toBe("apple.webp")
  })

  test("animated-first falls back to name order when everything is static", () => {
    const still = entries.filter((entry) => !isAnimated(entry.name))
    expect(pickWallpaper(still, "animated-first").name).toBe("mango.jpg")
  })

  test("random always returns one of the entries", () => {
    for (let i = 0; i < 20; i++) expect(entries).toContain(pickWallpaper(entries, "random"))
  })

  test("isAnimated covers gif, apng and webp only", () => {
    expect(["a.gif", "b.apng", "c.webp"].every(isAnimated)).toBe(true)
    expect(["a.png", "b.jpg"].some(isAnimated)).toBe(false)
  })
})

describe("wallpaper cache", () => {
  const entries = [
    { folder: "/a", name: "one.png" },
    { folder: "/b", name: "two.gif" },
    { folder: "/a", name: "three.jpg" },
  ]

  test("round-trips folders and entries without repeating the path per entry", () => {
    const raw = encodeWallpaperCache(["/a", "/b"], entries)
    const cache = decodeWallpaperCache(raw)

    expect(cache?.folders).toEqual(["/a", "/b"])
    expect(cache?.entries).toEqual(entries)
    // Two distinct folders, so each path appears once in the folder list, not once per entry.
    expect(raw.split("/a").length - 1).toBe(1)
    expect(raw.split("/b").length - 1).toBe(1)
  })

  test("a folder missing from the list is rebuilt from its entries", () => {
    const cache = decodeWallpaperCache(encodeWallpaperCache(["/a"], entries))
    expect(cache?.entries).toEqual(entries)
  })

  test("a corrupt or foreign file decodes to undefined instead of throwing", () => {
    expect(decodeWallpaperCache("not json")).toBeUndefined()
    expect(decodeWallpaperCache("{}")).toBeUndefined()
    expect(decodeWallpaperCache('{"folders":["/a"],"entries":[[9,"x"],[0,3],[0,"ok.png"]]}')?.entries).toEqual([
      { folder: "/a", name: "ok.png" },
    ])
  })
})

describe("collectWallpapers", () => {
  // A tiny in-memory tree: /root has a photo, a nested folder and a non-image.
  const tree: Record<string, { name: string; dir?: boolean }[]> = {
    "/root": [
      { name: "a.png" },
      { name: "notes.txt" },
      { name: "sub", dir: true },
      { name: ".hidden", dir: true },
    ],
    "/root/sub": [{ name: "b.jpg" }, { name: "deeper", dir: true }],
    "/root/sub/deeper": [{ name: "c.gif" }],
    "/root/.hidden": [{ name: "secret.png" }],
  }
  const readdir = async (directory: string) =>
    (tree[directory] ?? []).map((entry) => ({ name: entry.name, isDirectory: () => entry.dir ?? false }))

  test("walks every nested sub-folder", async () => {
    const found = await collectWallpapers(["/root"], readdir)
    expect(found.map((entry) => entry.name).sort()).toEqual(["a.png", "b.jpg", "c.gif"])
  })

  test("a missing folder is skipped, not fatal", async () => {
    expect(await collectWallpapers(["/nope", "/root"], readdir)).toHaveLength(3)
  })

  test("hidden folders are ignored", async () => {
    expect((await collectWallpapers(["/root"], readdir)).some((entry) => entry.name === "secret.png")).toBe(false)
  })

  test("the cap bounds a huge tree", async () => {
    expect(await collectWallpapers(["/root"], readdir, { maxEntries: 2 })).toHaveLength(2)
  })
})
