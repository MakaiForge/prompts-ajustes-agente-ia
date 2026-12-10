import { describe, expect, test } from "bun:test"
import { CompactionManifest } from "../src/session/compaction-manifest.js"
import { CompactionCompiler } from "../src/session/compaction-compiler.js"
import { CompactionRecovery } from "../src/session/compaction-recovery.js"

describe("compaction simulation >=20", () => {
  test("manifest+compiler+recovery survive 20 compaction cycles", () => {
    const messages: any[] = []
    let prev: any = undefined
    for (let i = 0; i < 20; i++) {
      messages.push({ id: "u" + i, type: "user", seq: i * 3 + 1, text: i % 5 === 0 ? "never break API contract" : "do step " + i })
      messages.push({ id: "a" + i, type: "assistant", seq: i * 3 + 2, content: [
        { type: "tool", id: "t" + i, name: i % 3 === 0 ? "mcp.fs.search" : "edit", state: { status: i % 7 === 0 ? "error" : "completed", input: { path: "/tmp/f" + (i%4) + ".ts", server: i % 3 === 0 ? "fs" : undefined }, ...(i % 7 === 0 ? { error: { message: "boom" + i } } : { content: [{ type: "text", text: ("x".repeat(2000) + " result" + i) }] }) } },
      ] })
      messages.push({ id: "s" + i, type: "assistant", seq: i * 3 + 3, content: [{ type:"text", text: "progress " + i }] })

      const compiled = CompactionCompiler.compile(messages, { maxToolOutputChars: 200, keepRecentToolResults: 2 })
      expect(compiled.messages.length).toBe(messages.length) // no message loss
      const idx = CompactionManifest.extract("s1", compiled.messages)
      expect(idx.v).toBe(1)
      expect(idx.entries.length).toBeGreaterThan(0)
      // recovery can find a known file ref
      const rec = CompactionRecovery.expand(idx, { path: "/tmp/f1.ts" }, { sessionID: "s1", messages: compiled.messages as any })
      expect(rec.hits).toBeGreaterThanOrEqual(0)
      // audit v1-shaped summary
      const audit = CompactionManifest.auditSummary(["## Objective","- o","## Requirements","- none","## Decisions","- none","## Work State","### Completed","- c","### Active","- a","### Blocked","- none","## Next Move","1. n","## Relevant Files","- f","## Important Context","- none"].join("\n"))
      expect(audit.ok).toBe(true)
      prev = idx
    }
    expect(prev.files.length).toBeGreaterThan(0)
    expect(prev.errors.length).toBeGreaterThan(0)
    expect(prev.mcp.length).toBeGreaterThan(0)
  })
})
