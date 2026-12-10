export namespace CompactionManifest {
  export type Kind = "message" | "tool_call" | "tool_result" | "mcp_tool" | "file" | "error" | "decision"

  export interface Ref {
    kind: Kind
    id: string
    seq?: number
    note?: string
  }

  export interface Entry {
    id: string
    kind: Kind
    seq?: number
    sessionID: string
    messageID?: string
    tool?: string
    server?: string
    status?: string
    path?: string
    hash?: string
    bytes?: number
    text?: string
    ts?: number
  }

  export interface Index {
    v: 1
    sessionID: string
    createdAt: number
    fromSeq?: number
    toSeq?: number
    entries: Entry[]
    files: string[]
    errors: string[]
    tools: string[]
    mcp: string[]
  }

  // Stryker disable next-line EqualityOperator: >= equivale a > quando length===n (slice(0) mesmo conteudo)
  const cap = <T>(xs: T[], n: number) => (xs.length > n ? xs.slice(xs.length - n) : xs)
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]

  const hash = (s: string) => {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return "fnv1a:" + (h >>> 0).toString(16)
  }

  // Stryker disable next-line ArrayDeclaration: fallback so alimenta textOf (vira "") e o loop de tools (string nao casa type tool)
  const partsOf = (msg: any) => Array.isArray(msg?.parts) ? msg.parts : Array.isArray(msg?.content) ? msg.content : []
  const textOf = (msg: any) => {
    if (typeof msg?.text === "string") return msg.text
    const ps = partsOf(msg)
    // Stryker disable next-line ConditionalExpression: true equivale (map/join de [] = ""); false e morto por teste
    if (ps.length) return ps.map((p: any) => (typeof p?.text === "string" ? p.text : "")).join("\n")
    return ""
  }

  export function extract(sessionID: string, messages: ReadonlyArray<any>): Index {
    const entries: Entry[] = []
    const files: string[] = []
    const errors: string[] = []
    const tools: string[] = []
    const mcp: string[] = []
    let fromSeq: number | undefined
    let toSeq: number | undefined

    for (const msg of messages as any[]) {
      const seq = typeof msg?.seq === "number" ? msg.seq : undefined
      // Stryker disable next-line ConditionalExpression: true equivale (atribuir undefined nao muda min/max); false e morto
      if (seq !== undefined) {
        // Stryker disable next-line EqualityOperator: seq duplicado nao muda o minimo
        if (fromSeq === undefined || seq < fromSeq) fromSeq = seq
        // Stryker disable next-line EqualityOperator: seq duplicado nao muda o maximo
        if (toSeq === undefined || seq > toSeq) toSeq = seq
      }
      const base = { sessionID, messageID: String(msg?.id ?? ""), seq, ts: typeof msg?.time === "number" ? msg.time : Date.now() }
      entries.push({ ...base, id: "msg:" + String(msg?.id ?? seq ?? entries.length), kind: "message", text: textOf(msg).slice(0, 240) })

      const role = msg?.type ?? msg?.role
      const parts = partsOf(msg)
      if (role === "assistant" && parts.length) {
        for (const p of parts) {
          if (p?.type !== "tool") continue
          // Stryker disable next-line OptionalChaining: p e objeto aqui (guard p?.type !== tool descarta null/string)
          const name = String(p?.name ?? "tool")
          // Stryker disable next-line OptionalChaining: p e objeto; o ?. interno cobre state ausente
          const status = String(p?.state?.status ?? "unknown")
          // Stryker disable next-line OptionalChaining: p e objeto
          const callID = String(p?.id ?? name)
          // Stryker disable next-line OptionalChaining: p e objeto; o ?. interno cobre state ausente
          const inp = p?.state?.input ?? {}
          // Stryker disable next-line OptionalChaining: inp nunca e nullish (?? {}); acesso a primitivo retorna undefined
          const path = typeof inp?.path === "string" ? inp.path : typeof inp?.filePath === "string" ? inp.filePath : typeof inp?.file_path === "string" ? inp.file_path : undefined
          // Stryker disable next-line OptionalChaining: inp nunca e nullish (?? {})
          const server = typeof inp?.server === "string" ? inp.server : name.startsWith("mcp.") ? name.split(".")[1] : undefined
          // Stryker disable next-line OptionalChaining: p e objeto; o ?. interno cobre state ausente
          const rawErr = p?.state?.error
          const errMsg = rawErr && typeof rawErr === "object" ? rawErr.message : rawErr
          const err = status === "error" ? String(errMsg === "" || errMsg == null ? "error" : errMsg).slice(0, 300) : undefined
          // Stryker disable next-line ConditionalExpression: out so e lido quando completed
          // Stryker disable next-line OptionalChaining: completed implica state definido; p e objeto
          // Stryker disable next-line StringLiteral: else "" nunca e usado (out so existe para completed)
          const out = status === "completed" ? JSON.stringify(p?.state?.content ?? "").slice(0, 500) : ""
          tools.push(name)
          if (server) mcp.push(server + ":" + name)
          // Stryker disable next-line ConditionalExpression: undefined em files e descartado por uniq/filter(Boolean)
          if (path) files.push(path)
          if (err) errors.push(name + ": " + err)
          entries.push({ ...base, id: "tool:" + callID, kind: server ? "mcp_tool" : "tool_call", tool: name, server, status, path, text: JSON.stringify(inp).slice(0, 300), hash: hash(JSON.stringify(inp)) })
          if (status === "completed" || status === "error") {
            entries.push({ ...base, id: "result:" + callID, kind: "tool_result", tool: name, server, status, path, text: (err ?? out).slice(0, 300), hash: hash(err ?? out), bytes: (err ?? out).length })
          }
        }
      }

      if (role === "user") {
        for (const line of textOf(msg).split(/\r?\n/)) {
          const t = line.trim()
          if (/^(never|do not|don't|n[oã]o|nunca|sempre|must not|must)\b/i.test(t) && t.length < 240) {
            entries.push({ ...base, id: "rule:" + hash(t), kind: "decision", text: t })
          }
        }
      }
    }

    return {
      v: 1,
      sessionID,
      createdAt: Date.now(),
      fromSeq,
      toSeq,
      entries: cap(entries, 2000),
      files: cap(uniq(files), 120),
      errors: cap(uniq(errors), 120),
      tools: cap(uniq(tools), 120),
      mcp: cap(uniq(mcp), 120),
    }
  }

  export function render(index: Index, maxChars = 3000) {
    const lines: string[] = []
    lines.push("<compaction-manifest>")
    lines.push("v=" + index.v + " session=" + index.sessionID + " seq=" + (index.fromSeq ?? "?") + ".." + (index.toSeq ?? "?") + " entries=" + index.entries.length)
    if (index.files.length) lines.push("files: " + index.files.slice(-20).join(", "))
    if (index.tools.length) lines.push("tools: " + index.tools.slice(-20).join(", "))
    if (index.mcp.length) lines.push("mcp: " + index.mcp.slice(-20).join(", "))
    if (index.errors.length) { lines.push("errors:"); for (const e of index.errors.slice(-10)) lines.push("- " + e) }
    const refs = index.entries.filter(e => e.kind === "tool_call" || e.kind === "mcp_tool" || e.kind === "tool_result").slice(-20)
    if (refs.length) lines.push("refs: " + refs.map(r => r.kind + ":" + (r.tool ?? "?") + "#" + (r.messageID ?? "" ) + (r.status ? "(" + r.status + ")" : "")).join(", "))
    lines.push("note: index only; original messages are source of truth. use refs to recover details.")
    lines.push("</compaction-manifest>")
    let out = lines.join("\n")
    if (out.length > maxChars) out = out.slice(0, maxChars) + "\n...(truncated)</compaction-manifest>"
    return out
  }

  export type Audit = { ok: boolean; missing: string[]; warnings: string[] }

  export function auditSummary(text: string): Audit {
    const missing: string[] = []
    const warnings: string[] = []
    // Stryker disable next-line StringLiteral: text || "" so muda quando text e ""; auditSummary da a mesma saida
    const t = text || ""
    const has = (re: RegExp) => re.test(t)
    // v1 headings
    const v1 = ["## Objective", "## Requirements", "## Decisions", "## Work State", "## Next Move", "## Relevant Files", "## Important Context"]
    // v2 headings
    const v2 = ["## Brief", "## User Intent Trail", "## Constraints", "## Errors and Dead Ends", "## Decisions", "## Status", "## Task Continuity", "## Open Issues", "## Next Steps", "## Mandatory Reading", "## Files Touched"]
    const isV2 = has(/## Brief\b/) || has(/## User Intent Trail\b/)
    const required = isV2 ? v2 : v1
    for (const h of required) if (!t.includes(h)) missing.push(h)
    if (/\b(TODO|TBD)\b/.test(t)) warnings.push("contains TODO/TBD")
    if (t.length < 80) warnings.push("summary too short")
    if (!has(/next|Next Steps|Next Move/i)) warnings.push("missing next action signal")
    return { ok: missing.length === 0, missing, warnings }
  }

  export function findByRef(index: Index, ref: Partial<Ref> & { path?: string; tool?: string }) {
    return index.entries.filter(e => {
      if (ref.id && e.id !== ref.id && e.messageID !== ref.id) return false
      if (ref.kind && e.kind !== ref.kind) return false
      if (ref.path && e.path !== ref.path) return false
      if (ref.tool && e.tool !== ref.tool) return false
      return true
    })
  }
}
