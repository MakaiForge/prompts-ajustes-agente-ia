import { describe, expect, test } from "bun:test"
import { CompactionManifest } from "../src/session/compaction-manifest.js"
import { CompactionRecovery } from "../src/session/compaction-recovery.js"

describe("CompactionRecovery", () => {
  test("expand returns original tool part by path", () => {
    const messages = [
      { id: "m2", type: "assistant", seq: 2, content: [
        { type: "tool", id: "c1", name: "edit", state: { status: "completed", input: { path: "/tmp/b.ts" }, content: [{type:"text",text:"ok"}] } },
      ] },
    ] as any
    const idx = CompactionManifest.extract("s1", messages)
    const res = CompactionRecovery.expand(idx, { path: "/tmp/b.ts" }, { sessionID: "s1", messages })
    expect(res.hits).toBeGreaterThan(0)
    expect(res.results[0].part.name).toBe("edit")
  })

  test("describe summarizes index", () => {
    const idx = CompactionManifest.extract("s1", [{ id:"m1", type:"user", seq:1, text:"hi" }] as any)
    const d = CompactionRecovery.describe(idx)
    expect(d.sessionID).toBe("s1")
    expect(d.entries).toBe(1)
  })
})
