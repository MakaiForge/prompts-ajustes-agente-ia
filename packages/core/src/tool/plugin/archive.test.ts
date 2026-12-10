import { describe, expect, test } from "bun:test"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "./archive"
describe("archive", () => {
  test("create zip, list e extract roundtrip", () => {
    const dir = mkdtempSync(join(tmpdir(), "arc-"))
    const src = join(dir, "src"); mkdirSync(join(src, "sub"), { recursive: true })
    writeFileSync(join(src, "a.txt"), "hello")
    writeFileSync(join(src, "sub", "b.txt"), "world")
    const zip = join(dir, "out.zip")
    expect(run({ action: "create", source: src, dest: zip }).ok).toBe(true)
    const list = run({ action: "list", path: zip })
    expect(list.entries!.map((e) => e.name).sort()).toEqual(["a.txt", "sub/b.txt"])
    const out = join(dir, "out")
    const ex = run({ action: "extract", path: zip, dest: out })
    expect(ex.ok).toBe(true)
    expect(readFileSync(join(out, "sub", "b.txt"), "utf8")).toBe("world")
  })
  test("gzip e gunzip", () => {
    const dir = mkdtempSync(join(tmpdir(), "gz-"))
    const f = join(dir, "x.txt"); writeFileSync(f, "data".repeat(100))
    const gz = join(dir, "x.gz")
    expect(run({ action: "gzip", source: f, dest: gz }).ok).toBe(true)
    const back = join(dir, "y.txt")
    expect(run({ action: "gunzip", source: gz, dest: back }).ok).toBe(true)
    expect(readFileSync(back, "utf8")).toBe("data".repeat(100))
  })
  test("arquivo inexistente retorna erro", () => {
    expect(run({ action: "list", path: "/nope/none.zip" }).ok).toBe(false)
  })
})
