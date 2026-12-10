import { describe, expect, test } from "bun:test"
import { run } from "./path"
describe("path", () => {
  test("join e normalize", () => {
    expect(run({ action: "join", paths: ["/a", "b", "..", "c"] }).text).toBe("/a/c")
  })
  test("basename", () => {
    expect(run({ action: "basename", path: "/x/y/z.txt" }).text).toBe("z.txt")
  })
  test("dirname", () => {
    expect(run({ action: "dirname", path: "/x/y/z.txt" }).text).toBe("/x/y")
  })
  test("extname", () => {
    expect(run({ action: "extname", path: "/x/.hidden" }).text).toBe("")
    expect(run({ action: "extname", path: "/x/a.tar.gz" }).text).toBe(".gz")
  })
  test("relative", () => {
    expect(run({ action: "relative", path: "/a/b/c", to: "/a/d/e" }).text).toBe("../../d/e")
  })
  test("windows separador", () => {
    expect(run({ action: "join", paths: ["C:/a", "b"], windows: true }).text).toBe("C:\\a\\b")
  })
  test("parse", () => {
    const r = run({ action: "parse", path: "/x/y/file.txt" })
    expect(r.parsed).toEqual({ root: "/", dir: "x/y", base: "file.txt", ext: ".txt", name: "file" })
  })
})
