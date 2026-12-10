import { describe, expect, test } from "bun:test"
import FastCheck from "fast-check"
import { CompactionManifest } from "../src/session/compaction-manifest.js"

const fc = FastCheck

// ---------- geradores ----------
const pathArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: 20 }),
  fc.constantFrom("/a.ts", "/b/c.ts", "/tmp/x", "/f0.ts", "/f1.ts"),
)
const toolNameArb = fc.constantFrom("bash", "read", "edit", "write", "mcp.fs.read", "mcp.git.status")
const statusArb = fc.constantFrom("completed", "error", "pending", "unknown")

const toolPartArb = fc
  .record({
    type: fc.constant("tool" as const),
    id: fc.string({ maxLength: 8 }),
    name: toolNameArb,
    state: fc.record({
      status: statusArb,
      input: fc.record({
        path: fc.option(pathArb, { nil: undefined }),
        server: fc.option(fc.string({ maxLength: 6 }), { nil: undefined }),
      }),
      content: fc.option(
        fc.array(fc.record({ type: fc.constant("text" as const), text: fc.string() }), { maxLength: 2 }),
        { nil: undefined },
      ),
      error: fc.option(fc.record({ message: fc.string() }), { nil: undefined }),
    }),
  })
  .map((p) => ({ ...p, id: p.id || "t" }))

const userMsgArb = fc.record({
  id: fc.string({ maxLength: 8 }),
  type: fc.constant("user" as const),
  seq: fc.integer({ min: 0, max: 1000 }),
  text: fc.oneof(
    fc.constant("never drop the database"),
    fc.constant("nunca remova o banco"),
    fc.constant("must keep evidence refs"),
    fc.string(),
  ),
})

const assistantMsgArb = fc.record({
  id: fc.string({ maxLength: 8 }),
  type: fc.constant("assistant" as const),
  seq: fc.integer({ min: 0, max: 1000 }),
  content: fc.array(toolPartArb, { maxLength: 4 }),
})

const msgArb = fc.oneof(userMsgArb, assistantMsgArb)
const msgsArb = fc.array(msgArb, { maxLength: 30 })

// ---------- helpers de expectativa ----------
function errorParts(msgs: readonly any[]) {
  const out: string[] = []
  for (const m of msgs) {
    if ((m?.type ?? m?.role) !== "assistant" || !Array.isArray(m?.content)) continue
    for (const p of m.content) {
      if (p?.type !== "tool" || p?.state?.status !== "error") continue
      const name = String(p?.name ?? "tool")
      const e = p?.state?.error
      const msg = e && typeof e === "object" ? e.message : e
      out.push(name + ": " + String(msg === "" || msg == null ? "error" : msg).slice(0, 300))
    }
  }
  return out
}

function inputPaths(msgs: readonly any[]) {
  const out = new Set<string>()
  for (const m of msgs) {
    if (!Array.isArray(m?.content)) continue
    for (const p of m.content) {
      if (p?.type !== "tool") continue
      const i = p?.state?.input ?? {}
      const path = typeof i.path === "string" ? i.path : typeof i.filePath === "string" ? i.filePath : typeof i.file_path === "string" ? i.file_path : undefined
      if (path) out.add(path)
    }
  }
  return out
}

function toolNames(msgs: readonly any[]) {
  const out = new Set<string>()
  for (const m of msgs) {
    if (!Array.isArray(m?.content)) continue
    for (const p of m.content) if (p?.type === "tool") out.add(String(p?.name ?? "tool"))
  }
  return out
}

const seqsOf = (msgs: readonly any[]) => msgs.map((m) => m?.seq).filter((n): n is number => typeof n === "number")

// ---------- propriedades ----------
describe("CompactionManifest.extract (property)", () => {
  test("fromSeq/toSeq sao o min/max dos seqs das mensagens", () => {
    fc.assert(
      fc.property(msgsArb, (msgs) => {
        const idx = CompactionManifest.extract("s1", msgs)
        const seqs = seqsOf(msgs)
        expect(idx.fromSeq).toBe(seqs.length ? Math.min(...seqs) : undefined)
        expect(idx.toSeq).toBe(seqs.length ? Math.max(...seqs) : undefined)
      }),
    )
  })

  test("entries nunca passam do teto de 2000", () => {
    fc.assert(
      fc.property(msgsArb, (msgs) => {
        expect(CompactionManifest.extract("s1", msgs).entries.length).toBeLessThanOrEqual(2000)
      }),
    )
  })

  test("todo tool call com status=error aparece em errors", () => {
    fc.assert(
      fc.property(msgsArb, (msgs) => {
        const idx = CompactionManifest.extract("s1", msgs)
        for (const expected of errorParts(msgs)) {
          expect(idx.errors).toContain(expected)
        }
      }),
    )
  })

  test("todo path de input vira file e todo tool vira tools", () => {
    fc.assert(
      fc.property(msgsArb, (msgs) => {
        const idx = CompactionManifest.extract("s1", msgs)
        for (const p of inputPaths(msgs)) expect(idx.files).toContain(p)
        for (const t of toolNames(msgs)) expect(idx.tools).toContain(t)
      }),
    )
  })

  test("linha de regra em mensagem de usuario gera entrada decision", () => {
    const ruleArb = fc.oneof(fc.constant("never drop DB"), fc.constant("must keep refs"), fc.constant("nunca remova"))
    fc.assert(
      fc.property(ruleArb, fc.string({ maxLength: 40 }), (rule, rest) => {
        const text = rule + (rest ? " " + rest : "")
        const msg = { id: "u", type: "user", seq: 0, text }
        const idx = CompactionManifest.extract("s1", [msg])
        const decisions = idx.entries.filter((e) => e.kind === "decision").map((e) => e.text)
        expect(decisions).toContain(text.trim())
      }),
    )
  })
})

describe("CompactionManifest.render (property)", () => {
  test("sempre comeca/termina nas tags e respeita maxChars", () => {
    fc.assert(
      fc.property(msgsArb, fc.integer({ min: 80, max: 3200 }), (msgs, maxChars) => {
        const out = CompactionManifest.render(CompactionManifest.extract("s1", msgs), maxChars)
        expect(out.startsWith("<compaction-manifest>")).toBe(true)
        expect(out.endsWith("</compaction-manifest>")).toBe(true)
        expect(out.length).toBeLessThanOrEqual(maxChars + 64)
      }),
    )
  })
})

describe("CompactionManifest.auditSummary (property)", () => {
  const headings = [
    "## Objective",
    "## Requirements",
    "## Decisions",
    "## Work State",
    "## Next Move",
    "## Relevant Files",
    "## Important Context",
  ]
  test("ok equivale a ausencia de headings faltando", () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const a = CompactionManifest.auditSummary(text)
        expect(a.ok).toBe(a.missing.length === 0)
      }),
    )
  })
  test("summary com todos os headings v1 e ok", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (extra) => {
        const body = headings.join("\n") + "\n" + extra
        expect(CompactionManifest.auditSummary(body).ok).toBe(true)
      }),
    )
  })
})

describe("CompactionManifest.findByRef (property)", () => {
  test("filtro por path/tool/kind/id so devolve entradas correspondentes", () => {
    fc.assert(
      fc.property(msgsArb, (msgs) => {
        const idx = CompactionManifest.extract("s1", msgs)
        const path = [...inputPaths(msgs)][0]
        if (path) {
          for (const e of CompactionManifest.findByRef(idx, { path })) expect(e.path).toBe(path)
        }
        const tool = [...toolNames(msgs)][0]
        if (tool) {
          for (const e of CompactionManifest.findByRef(idx, { tool })) expect(e.tool).toBe(tool)
        }
        const kind = idx.entries[0]?.kind
        if (kind) {
          const got = CompactionManifest.findByRef(idx, { kind })
          expect(got.length).toBeGreaterThan(0)
          for (const e of got) expect(e.kind).toBe(kind)
        }
        const sample = idx.entries[0]
        if (sample) {
          for (const e of CompactionManifest.findByRef(idx, { id: sample.id })) {
            expect(e.id === sample.id || e.messageID === sample.id).toBe(true)
          }
        }
        // filtro por id inexistente nao pode devolver nada
        expect(CompactionManifest.findByRef(idx, { id: "___nao_existe___" }).length).toBe(0)
      }),
    )
  })
})
