import { describe, expect, test } from "bun:test"
import { CompactionManifest } from "../src/session/compaction-manifest.js"

describe("CompactionManifest", () => {
  test("extract indexes tool calls and errors", () => {
    const idx = CompactionManifest.extract("s1", [
      { id: "m1", type: "user", seq: 1, text: "never delete prod db" },
      { id: "m2", type: "assistant", seq: 2, content: [
        { type: "tool", id: "c1", name: "read", state: { status: "completed", input: { path: "/tmp/a.ts" }, content: [{ type: "text", text: "ok" }] } },
        { type: "tool", id: "c2", name: "mcp.fs.search", state: { status: "error", input: { server: "fs", q: "x" }, error: { message: "boom" } } },
      ] },
    ] as any)
    expect(idx.v).toBe(1)
    expect(idx.files).toContain("/tmp/a.ts")
    expect(idx.errors.some(e => e.includes("boom"))).toBe(true)
    expect(idx.mcp.some(x => x.includes("fs"))).toBe(true)
    expect(idx.entries.some(e => e.kind === "tool_call" && e.tool === "read")).toBe(true)
    expect(idx.entries.some(e => e.kind === "tool_result" && e.status === "error")).toBe(true)
  })

  test("auditSummary accepts v1 and flags missing", () => {
    const ok = CompactionManifest.auditSummary([
      "## Objective", "- x",
      "## Requirements", "- none",
      "## Decisions", "- none",
      "## Work State", "### Completed", "- none", "### Active", "- none", "### Blocked", "- none",
      "## Next Move", "1. do y",
      "## Relevant Files", "- a.ts: reason",
      "## Important Context", "- none",
    ].join("\n"))
    expect(ok.ok).toBe(true)
    const bad = CompactionManifest.auditSummary("## Objective\n- only this")
    expect(bad.ok).toBe(false)
    expect(bad.missing.length).toBeGreaterThan(0)
  })

  test("findByRef locates entries", () => {
    const idx = CompactionManifest.extract("s1", [
      { id: "m2", type: "assistant", seq: 2, content: [
        { type: "tool", id: "c1", name: "edit", state: { status: "completed", input: { path: "/tmp/b.ts" }, content: [] } },
      ] },
    ] as any)
    const hits = CompactionManifest.findByRef(idx, { path: "/tmp/b.ts" })
    expect(hits.length).toBeGreaterThan(0)
  })

  test("handles parts shape", () => {
    const idx = CompactionManifest.extract("s1", [
      { id: "m2", role: "assistant", seq: 2, parts: [
        { type: "tool", id: "c1", name: "read", state: { status: "completed", input: { path: "/tmp/c.ts" }, content: [{ type: "text", text: "ok" }] } },
      ] },
    ] as any)
    expect(idx.files).toContain("/tmp/c.ts")
  })
})
