import { describe, expect, test } from "bun:test"
import { CompactionManifest } from "../src/session/compaction-manifest.js"
import { SessionCompaction } from "../src/session/compaction.js"

describe("compaction v2 template/audit", () => {
  test("buildPrompt v2 has 11 sections", () => {
    const p = SessionCompaction.buildPrompt(false, false, false, "v2")
    for (const h of ["## Brief","## User Intent Trail","## Constraints","## Errors and Dead Ends","## Decisions","## Status","## Task Continuity","## Open Issues","## Next Steps","## Mandatory Reading","## Files Touched"]) {
      expect(p).toContain(h)
    }
  })

  test("auditSummary accepts v2", () => {
    const ok = CompactionManifest.auditSummary([
      "## Brief","- x","## User Intent Trail","- u","## Constraints","- none","## Errors and Dead Ends","- none","## Decisions","- none","## Status","### Completed","- c","### In Progress","- i","### Blocked","- none","## Task Continuity","- t","## Open Issues","- none","## Next Steps","1. n","## Mandatory Reading","- a.ts","## Files Touched","- a.ts R"
    ].join("\n"))
    expect(ok.ok).toBe(true)
  })
})
