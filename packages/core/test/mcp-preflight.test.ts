import { expect, test } from "bun:test"
import path from "node:path"
import { missingLocalCommand } from "@opencode/core/mcp/connection"

const missing = path.join(import.meta.dir, "definitely-not-installed-mcp-binary")
const existing = process.execPath

test("reports an absolute binary that does not exist", () => {
  expect(missingLocalCommand({ command: [missing] })).toBe(missing)
})

test("accepts an existing absolute binary", () => {
  expect(missingLocalCommand({ command: [existing] })).toBeUndefined()
})

test("checks the script argument of an interpreter", () => {
  expect(missingLocalCommand({ command: ["bash", missing] })).toBe(missing)
  expect(missingLocalCommand({ command: ["bash", existing] })).toBeUndefined()
})

test("does not guess bare command names resolved on PATH", () => {
  expect(missingLocalCommand({ command: ["definitely-not-a-real-command-xyz"] })).toBeUndefined()
})

test("resolves a relative path against cwd", () => {
  expect(missingLocalCommand({ command: ["./bin/mcp"], cwd: "/tmp" })).toBe(path.resolve("/tmp", "bin/mcp"))
})
