import { describe, expect, test } from "bun:test"
import FastCheck from "fast-check"
import { CompactionManifest } from "../src/session/compaction-manifest.js"

const fc = FastCheck

const norm = (x: any) => ({
  ...x,
  createdAt: 0,
  entries: (x.entries ?? []).map((e: any) => ({ ...e, ts: 0 })),
})

const fnv1a = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return "fnv1a:" + (h >>> 0).toString(16)
}

const rich: any[] = [
  null,
  undefined,
  { time: 111, text: "never drop DB\nTODO later\nok", type: "user" },
  { id: "u2", type: "user", seq: 5, time: 222, content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] },
  { id: "u3", role: "user", seq: 1, time: 333, parts: [{ type: "text", text: "p" }] },
  { id: "u4", type: "user", seq: 9, time: 444 },
  { id: "u5", type: "user", seq: 2, time: 445, text: "must keep\nnão remova\nsempre ok\ndo not x\ndon't y\nNever z\nMUST w" },
  { id: "u6", type: "user", seq: 3, time: 446, text: "never " + "x".repeat(240) },
  { id: "u7", type: "user", seq: 4, time: 447, text: "must " + "y".repeat(235) },
  { id: "u8", type: "user", seq: 6, time: 448, text: "neverb must-not\nneo nzo\nx never\nNEVER upper\nnunca\nsempre\nmust not\nnão" },
  { id: 0, type: "", role: "user", seq: 7, time: 449, text: "hi" },
  { id: "u9", type: "user", seq: 8, time: 450, content: [{ type: "tool", id: "ut", name: "should-not", state: { status: "completed", input: {}, content: [] } }, { type: "text" }] },
  { id: "a1", type: "assistant", seq: 10, time: 555, parts: [
    { type: "tool", name: "bash", state: { status: "completed", input: { path: "/p1" }, content: [{ type: "text", text: "OUT" }] } },
    { type: "tool", id: "c2", name: "mcp.fs.read", state: { status: "error", input: {}, error: "boom" } },
    { type: "tool", id: "c3", name: "mcp.git.status", state: { status: "error", input: { server: "gs" }, error: { message: "" } } },
    { type: "tool", id: "c4", name: "read", state: { status: "completed", input: { filePath: "/fp" }, content: "notarray" } },
    { type: "tool", id: "c5", name: "write", state: { status: "completed", input: { file_path: "/fp2" }, content: [{ type: "text", text: "w" }] } },
    { type: "tool", id: "c6", name: "noop" },
    { type: "tool", id: "c7", name: "", state: { status: "error", input: { path: "/e", file_path: "/f2" }, error: "boom" } },
    { type: "tool", id: "c8", name: "x.y.z", state: { status: "error", input: false, error: null } },
    { type: "tool", id: "c9", name: "nst", state: { status: "completed", input: { path: "/dup" }, content: [{ type: "text", text: "hello" }] } },
    { type: "tool", id: "c0", name: "nst2", state: { status: "completed", input: { path: "/dup" }, content: [{ type: "text" }] } },
    { type: "tool", id: "c0", name: "nst3", state: { status: "completed", input: { path: "/dup" }, content: "notarray" } },
    { type: "tool", id: "c1", name: "dup" },
    { type: "tool", id: "c1b", name: "dup", state: { status: "unknown", input: { path: 5, filePath: 6, file_path: 7 } } },
    { type: "text", text: "ignored" },
    null,
  ] },
  { id: "a2", role: "assistant", seq: 11 },
  { id: "a3", type: "assistant", seq: 12, parts: [] },
]

describe("extract (kill)", () => {
  test("cenario rico (snapshot)", () => {
    expect(norm(CompactionManifest.extract("S", rich))).toMatchSnapshot()
  })

  test("messageID usa id numerico 0", () => {
    const idx = CompactionManifest.extract("S", [{ id: 0, type: "user", seq: 0, text: "x" }])
    expect(idx.entries[0].messageID).toBe("0")
    expect(idx.entries[0].id).toBe("msg:0")
  })

  test("id vazio/ausente cai no fallback certo", () => {
    const idx = CompactionManifest.extract("S", [
      { type: "user", seq: 7, text: "a" },
      { type: "user", text: "b" },
    ] as any)
    expect(idx.entries[0].id).toBe("msg:7")
    expect(idx.entries[1].id).toBe("msg:1")
  })

  test("type vazio nao vira role (?? nao e ||)", () => {
    const idx = CompactionManifest.extract("S", [{ id: "z", type: "", role: "user", seq: 1, text: "never z" }])
    expect(idx.entries.filter((e) => e.kind === "decision").length).toBe(0)
  })

  test("so assistant gera tool entries", () => {
    const idx = CompactionManifest.extract("S", [{ id: "u", type: "user", seq: 1, content: [{ type: "tool", id: "x", name: "leak", state: { status: "completed", input: {}, content: [] } }] }])
    expect(idx.tools).not.toContain("leak")
  })

  test("tools/files unicos e ignoram nome vazio", () => {
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [
      { type: "tool", id: "1", name: "", state: { status: "completed", input: { path: "/p" }, content: [] } },
      { type: "tool", id: "2", name: "dup", state: { status: "completed", input: { path: "/p" }, content: [] } },
      { type: "tool", id: "3", name: "dup", state: { status: "completed", input: { path: "/p" }, content: [] } },
    ] }])
    expect(idx.tools).toEqual(["dup"])
    expect(idx.files).toEqual(["/p"])
  })

  test("hash = FNV-1a do JSON do input (property)", () => {
    fc.assert(fc.property(fc.string(), fc.string(), fc.integer(), (a, b, n) => {
      const inp = { path: a, filePath: b, n }
      const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, time: 1, parts: [{ type: "tool", id: "t", name: "x", state: { status: "completed", input: inp, content: [] } }] }])
      const call = idx.entries.find((e) => e.kind === "tool_call")!
      expect(call.hash).toBe(fnv1a(JSON.stringify(inp)))
    }), { numRuns: 150 })
  })

  test("createdAt e ts", () => {
    const before = Date.now()
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "user", seq: 2, time: 1234, text: "hello" }])
    expect(typeof idx.createdAt).toBe("number")
    expect(idx.createdAt).toBeGreaterThanOrEqual(before)
    expect(idx.entries[0].ts).toBe(1234)
    const idx2 = CompactionManifest.extract("S", [{ id: "b", type: "user", seq: 3, text: "hi" }])
    expect(typeof idx2.entries[0].ts).toBe("number")
  })

  test("cap de entries em 2000 mantem os ultimos", () => {
    const msgs = Array.from({ length: 2005 }, (_, i) => ({ id: "m" + i, type: "user", seq: i, time: 1, text: "x" }))
    const idx = CompactionManifest.extract("S", msgs)
    expect(idx.entries.length).toBe(2000)
    expect(idx.entries[0].id).toBe("msg:m5")
    expect(idx.entries[1999].id).toBe("msg:m2004")
  })

  test("caps de files/tools/mcp/errors em 120", () => {
    const parts = Array.from({ length: 125 }, (_, i) => ({
      type: "tool",
      id: "c" + i,
      name: "mcp.s" + i + ".read",
      state: { status: i % 2 ? "error" : "completed", input: { path: "/f" + i, server: "srv" + i }, error: { message: "E" + i }, content: [] },
    }))
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, time: 1, parts }])
    expect(idx.files.length).toBe(120)
    expect(idx.files[0]).toBe("/f5")
    expect(idx.files[119]).toBe("/f124")
    expect(idx.tools.length).toBe(120)
    expect(idx.tools[0]).toBe("mcp.s5.read")
    expect(idx.mcp.length).toBe(120)
    expect(idx.mcp[0]).toBe("srv5:mcp.s5.read")
    expect(idx.errors.length).toBe(62)
    expect(idx.errors[0]).toBe("mcp.s1.read: E1")
    expect(idx.errors[61]).toBe("mcp.s123.read: E123")
  })
})

describe("decisoes (kill)", () => {
  const hasDecision = (text: string) =>
    CompactionManifest.extract("S", [{ id: "u", type: "user", seq: 1, text }]).entries.some((e) => e.kind === "decision")

  test("palavras-chave e fronteiras", () => {
    const cases: Array<[string, boolean]> = [
      ["never x", true], ["Never x", true], ["NEVER X", true],
      ["do not x", true], ["don't x", true], ["não x", true], ["nao x", false],
      ["nunca x", true], ["sempre x", true], ["must not x", true], ["must x", true],
      ["neverb x", false], ["x never x", false], ["done x", false],
    ]
    for (const [text, expected] of cases) expect(hasDecision(text)).toBe(expected)
  })

  test("limite de 240 caracteres (nao <=)", () => {
    expect(hasDecision("never " + "x".repeat(233))).toBe(true)
    expect(hasDecision("never " + "x".repeat(234))).toBe(false)
  })

  test("divide por LF e CRLF", () => {
    const lf = CompactionManifest.extract("S", [{ id: "u", type: "user", seq: 1, text: "a\nnever b" }]).entries.filter((e) => e.kind === "decision")
    expect(lf.map((e) => e.text)).toEqual(["never b"])
    const crlf = CompactionManifest.extract("S", [{ id: "u", type: "user", seq: 1, text: "a\r\nnever b" }]).entries.filter((e) => e.kind === "decision")
    expect(crlf.map((e) => e.text)).toEqual(["never b"])
  })
})

const baseIndex = (over: any = {}): any => ({
  v: 1, sessionID: "X", createdAt: 0, fromSeq: undefined, toSeq: undefined,
  entries: [], files: [], tools: [], mcp: [], errors: [], ...over,
})

const fullIndex = () => baseIndex({
  fromSeq: 1, toSeq: 9,
  files: Array.from({ length: 25 }, (_, i) => "/file" + i),
  tools: Array.from({ length: 25 }, (_, i) => "tool" + i),
  mcp: Array.from({ length: 25 }, (_, i) => "srv" + i + ":mcp.x" + i),
  errors: Array.from({ length: 15 }, (_, i) => "err" + i),
  entries: [
    { id: "e1", kind: "tool_call", tool: "bash", messageID: "m1", status: "completed", sessionID: "X", ts: 0 },
    { id: "e2", kind: "mcp_tool", tool: "mcp.fs.read", messageID: "m2", status: "error", sessionID: "X", ts: 0 },
    { id: "e3", kind: "tool_result", tool: "", messageID: "", status: "", sessionID: "X", ts: 0 },
    { id: "e4", kind: "message", sessionID: "X", ts: 0 },
    { id: "e5", kind: "decision", text: "never", sessionID: "X", ts: 0 },
    { id: "e6", kind: "tool_call", sessionID: "X", ts: 0 },
  ],
})

describe("render (kill)", () => {
  test("completo (snapshot)", () => {
    expect(CompactionManifest.render(fullIndex())).toMatchSnapshot()
  })
  test("vazio (snapshot)", () => {
    expect(CompactionManifest.render(baseIndex())).toMatchSnapshot()
  })
  test("nao trunca quando cabe", () => {
    const out = CompactionManifest.render(baseIndex(), 10000)
    expect(out.endsWith("</compaction-manifest>")).toBe(true)
    expect(out.includes("...(truncated)")).toBe(false)
  })
  test("trunca exatamente e respeita maxChars", () => {
    const idx = baseIndex({ sessionID: "X".repeat(4000) })
    const full = CompactionManifest.render(idx, 1e9)
    const out = CompactionManifest.render(idx, 60)
    expect(out).toBe(full.slice(0, 60) + "\n...(truncated)</compaction-manifest>")
    const exact = CompactionManifest.render(baseIndex(), full.length)
    expect(exact).toBe(CompactionManifest.render(baseIndex(), 1e9))
  })
})

describe("auditSummary (kill)", () => {
  const v1 = "## Objective\n## Requirements\n## Decisions\n## Work State\n## Next Move\n## Relevant Files\n## Important Context\nNext action here"
  const v2 = "## Brief\n## User Intent Trail\n## Constraints\n## Errors and Dead Ends\n## Decisions\n## Status\n## Task Continuity\n## Open Issues\n## Next Steps\n## Mandatory Reading\n## Files Touched\nnext"
  const cases: Record<string, string> = {
    vazio: "",
    v1_completo: v1,
    v2_completo: v2,
    so_brief: "## Brief\nnext",
    so_intent: "## User Intent Trail\nnext",
    sem_next: v2.replace(/next/g, "later"),
    com_todo: v2 + " TODO",
    com_tbd: v2 + " TBD",
    todos_plural: v2 + " TODOS",
    todo_minusculo: v2 + " todo",
    next_steps: v2.replace("next", "Next Steps"),
    next_move: v2.replace("next", "Next Move"),
    next_maiusculo: v2.replace("next", "NEXT"),
    curto79: "x".repeat(79),
    curto80: "x".repeat(80),
  }
  for (const [name, text] of Object.entries(cases)) {
    test("audit: " + name, () => {
      expect(CompactionManifest.auditSummary(text)).toMatchSnapshot()
    })
  }
  test("fronteira de tamanho 80 (nao <=)", () => {
    expect(CompactionManifest.auditSummary("x".repeat(79)).warnings).toContain("summary too short")
    expect(CompactionManifest.auditSummary("x".repeat(80)).warnings).not.toContain("summary too short")
  })
  test("sinal de proxima acao", () => {
    const base = "x".repeat(80)
    for (const s of ["next", "Next Steps", "Next Move", "NEXT"]) {
      expect(CompactionManifest.auditSummary(base + " " + s).warnings).not.toContain("missing next action signal")
    }
    expect(CompactionManifest.auditSummary(base + " later").warnings).toContain("missing next action signal")
  })
  test("ok equivale a missing vazio", () => {
    expect(CompactionManifest.auditSummary(v1).ok).toBe(true)
    expect(CompactionManifest.auditSummary("nada").ok).toBe(false)
  })
})

describe("findByRef (kill)", () => {
  const idx = CompactionManifest.extract("S", rich)
  test("filtros por id/kind/path/tool (snapshot)", () => {
    const refs: any[] = [
      {},
      { path: "/p1" },
      { tool: "bash" },
      { kind: "tool_call" },
      { kind: "mcp_tool" },
      { kind: "decision" },
      { id: "msg:u2" },
      { id: "u2" },
      { path: "/nada", tool: "bash" },
      { id: "msg:u2", kind: "message" },
    ]
    expect(refs.map((r) => CompactionManifest.findByRef(idx, r).map((e) => e.id))).toMatchSnapshot()
  })
  test("id casa em e.id ou e.messageID e nada mais", () => {
    const byId = CompactionManifest.findByRef(idx, { id: "u2" })
    expect(byId.length).toBeGreaterThan(0)
    for (const e of byId) expect(e.id === "u2" || e.messageID === "u2").toBe(true)
    expect(CompactionManifest.findByRef(idx, { id: "___nao_existe___" })).toEqual([])
    expect(CompactionManifest.findByRef(idx, {})).toEqual(idx.entries)
  })
})


describe("truncamentos e limites (kill)", () => {
  test("nome ausente vira tool", () => {
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [{ type: "tool", id: "t" }] }])
    const call = idx.entries.find((e) => e.id === "tool:t")!
    expect(call.tool).toBe("tool")
    expect(call.status).toBe("unknown")
    expect(call.hash).toBe(fnv1a("{}"))
  })

  test("erro longo trunca em 300", () => {
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [{ type: "tool", id: "t", name: "x", state: { status: "error", input: {}, error: { message: "e".repeat(400) } } }] }])
    const res = idx.entries.find((e) => e.id === "result:t")!
    expect((res.text as string).length).toBe(300)
    expect(res.bytes).toBe(300)
  })

  test("conteudo completo longo trunca out em 500 e resultado em 300", () => {
    const body = "z".repeat(600)
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [{ type: "tool", id: "t", name: "x", state: { status: "completed", input: {}, content: [{ type: "text", text: body }] } }] }])
    const res = idx.entries.find((e) => e.id === "result:t")!
    expect(res.bytes).toBe(500)
    expect((res.text as string).length).toBe(300)
  })

  test("input grande trunca o texto da chamada em 300", () => {
    const big = "p".repeat(400)
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [{ type: "tool", id: "t", name: "x", state: { status: "completed", input: { path: big }, content: [] } }] }])
    const call = idx.entries.find((e) => e.id === "tool:t")!
    expect((call.text as string).length).toBe(300)
    expect(call.hash).toBe(fnv1a(JSON.stringify({ path: big })))
  })

  test("completed sem content usa string vazia (2 bytes)", () => {
    const idx = CompactionManifest.extract("S", [{ id: "a", type: "assistant", seq: 1, parts: [{ type: "tool", id: "t", name: "x", state: { status: "completed", input: {} } }] }])
    const res = idx.entries.find((e) => e.id === "result:t")!
    expect(res.bytes).toBe(2)
  })

  test("render mostra no maximo 20 refs", () => {
    const entries = Array.from({ length: 25 }, (_, i) => ({ id: "e" + i, kind: "tool_call", tool: "t" + i, messageID: "m" + i, status: "completed", sessionID: "X", ts: 0 }))
    const out = CompactionManifest.render(baseIndex({ entries }))
    expect((out.match(/tool_call:/g) || []).length).toBe(20)
    expect(out).toContain("tool_call:t24#m24(completed)")
    expect(out).not.toContain("tool_call:t4#m4(completed)")
  })

  test("trunca quando out.length === maxChars (nao >=)", () => {
    const small = baseIndex()
    const full = CompactionManifest.render(small, 1e9)
    expect(CompactionManifest.render(small, full.length)).toBe(full)
  })
})

describe("trim de decisao (kill)", () => {
  const dec = (text: string) => CompactionManifest.extract("S", [{ id: "u", type: "user", seq: 1, text }]).entries.filter((e) => e.kind === "decision")
  test("espaco a esquerda precisa de trim para casar ^never", () => {
    expect(dec("  never x").map((e) => e.text)).toEqual(["never x"])
  })
  test("espaco a direita e removido do texto guardado", () => {
    expect(dec("never x   ").map((e) => e.text)).toEqual(["never x"])
  })
})
