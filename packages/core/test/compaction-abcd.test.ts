import { describe, expect, test } from "bun:test"
import { CompactionManifest } from "../src/session/compaction-manifest.js"
import { CompactionCompiler } from "../src/session/compaction-compiler.js"
import { CompactionRecovery } from "../src/session/compaction-recovery.js"

describe("compaction A-D metrics (pure)", () => {
  test("B compiler reduces oversized tool payload while preserving refs/originals", () => {
    const big = "payload:" + "x".repeat(8000)
    const msgs = [{ id:"a1", type:"assistant", seq:1, content:[{ type:"tool", id:"t1", name:"mcp.fs.read", state:{ status:"completed", input:{path:"/tmp/big.txt", server:"fs"}, content:[{type:"text", text: big}] } }]}] as any
    const before = JSON.stringify(msgs).length
    const out = CompactionCompiler.compile(msgs as any, { maxToolOutputChars: 300, keepRecentToolResults: 0 })
    const after = JSON.stringify(out.messages).length
    expect(after).toBeLessThan(before)
    expect((out.messages[0] as any).content[0].state.content[0].text.length).toBeLessThan(big.length)
    expect(out.stats.trimmed).toBe(1)
    // original untouched
    expect((msgs[0].content[0].state.content[0].text as string).length).toBe(big.length)
  })

  test("D integrated manifest+audit+recovery keeps evidence refs after 20 mixed events", () => {
    const messages: any[] = []
    for (let i=0;i<20;i++) {
      messages.push({ id:"u"+i, type:"user", seq:i*2+1, text: i===0 ? "never drop DB" : "step "+i })
      messages.push({ id:"a"+i, type:"assistant", seq:i*2+2, content:[
        { type:"tool", id:"c"+i, name: i%2?"mcp.fs.search":"edit", state: i%4===0
          ? { status:"error", input:{path:"/f"+i+".ts", server:i%2?"fs":undefined}, error:{message:"E"+i} }
          : { status:"completed", input:{path:"/f"+i+".ts", server:i%2?"fs":undefined}, content:[{type:"text",text:"ok"+i}] } }
      ]})
    }
    const idx = CompactionManifest.extract("s1", messages)
    const rec = CompactionRecovery.expand(idx, { path:"/f3.ts" }, { sessionID:"s1", messages })
    expect(rec.hits).toBeGreaterThan(0)
    expect(idx.errors.length).toBeGreaterThan(0)
    expect(idx.mcp.length).toBeGreaterThan(0)
    const audit = CompactionManifest.auditSummary(["## Brief","- s","## User Intent Trail","- u","## Constraints","- c","## Errors and Dead Ends","- e","## Decisions","- d","## Status","### Completed","- ok","### In Progress","- none","### Blocked","- none","## Task Continuity","- t","## Open Issues","- none","## Next Steps","1. n","## Mandatory Reading","- /f3.ts","## Files Touched","- /f3.ts W"].join("\n"))
    expect(audit.ok).toBe(true)
  })
})
