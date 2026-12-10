import { describe, expect, test } from "bun:test"
import { CompactionCompiler } from "../src/session/compaction-compiler.js"

describe("CompactionCompiler", () => {
  test("trims large tool outputs but keeps recent", () => {
    const big = "x".repeat(5000)
    const msgs = [{ id:"a", type:"assistant", seq:1, content:[
      { type:"tool", id:"t1", name:"bash", state:{ status:"completed", input:{cmd:"a"}, content:[{type:"text", text: big}] } },
      { type:"tool", id:"t2", name:"bash", state:{ status:"completed", input:{cmd:"b"}, content:[{type:"text", text: "small"}] } },
    ]}] as any
    const out = CompactionCompiler.compile(msgs, { maxToolOutputChars: 100, keepRecentToolResults: 1 })
    const first = (out.messages[0] as any).content[0].state.content[0].text
    const second = (out.messages[0] as any).content[1].state.content[0].text
    expect(first.length).toBeLessThan(300)
    expect(second).toContain("small")
    expect(out.stats.trimmed).toBe(1)
  })

  test("dedupes identical completed tool calls", () => {
    const msgs = [{ id:"a", type:"assistant", seq:1, content:[
      { type:"tool", id:"t1", name:"read", state:{ status:"completed", input:{path:"/a"}, content:[{type:"text", text:"one"}] } },
      { type:"tool", id:"t2", name:"read", state:{ status:"completed", input:{path:"/a"}, content:[{type:"text", text:"two"}] } },
    ]}] as any
    const out = CompactionCompiler.compile(msgs, { keepRecentToolResults: 10 })
    const first = JSON.stringify((out.messages[0] as any).content[0].state.content)
    expect(first).toContain("deduped")
    expect(out.stats.deduped).toBe(1)
  })

  test("does not mutate original messages", () => {
    const big = "y".repeat(2000)
    const msgs = [{ id:"a", type:"assistant", seq:1, content:[
      { type:"tool", id:"t1", name:"bash", state:{ status:"completed", input:{cmd:"x"}, content:[{type:"text", text: big}] } },
    ]}] as any
    CompactionCompiler.compile(msgs, { maxToolOutputChars: 100, keepRecentToolResults: 0 })
    const original = (msgs[0].content[0] as any).state.content[0].text
    expect(original.length).toBe(2000)
  })
})
