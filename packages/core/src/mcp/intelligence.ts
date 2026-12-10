export namespace McpIntelligence {
  export type Decision = "KEEP_ACTIVE" | "ACTIVATE" | "DEFER" | "DEACTIVATE" | "PINNED" | "REQUIRES_APPROVAL"
  export type Mode = "AUTO" | "ASSISTED" | "MANUAL"

  export interface ToolMeta {
    name: string
    server: string
    description?: string
    schema?: unknown
    keywords?: string[]
    categories?: string[]
    params?: string[]
    examples?: string[]
    costTokens?: number
    reliability?: number
    successCount?: number
    failCount?: number
  }

  export interface ServerMeta {
    id: string
    name: string
    description?: string
    categories?: string[]
    tags?: string[]
    languages?: string[]
    capabilities?: string[]
    tools: ToolMeta[]
    status?: "registered" | "indexed" | "disconnected" | "starting" | "connected" | "ready" | "unhealthy" | "stopping" | "disabled" | "error"
    hash?: string
    permissions?: { autoActivate?: boolean; destructive?: boolean; requiresApproval?: boolean }
    usage?: number
    successRate?: number
  }

  export interface ContextSignal {
    text: string
    intent?: string
    project?: string
    languages?: string[]
    actions?: string[]
    capabilities?: string[]
    phase?: string
    recentTools?: string[]
    previousResults?: string[]
  }

  export interface ScoredTool {
    tool: ToolMeta
    score: number
    lexical: number
    semantic: number
    context: number
    history: number
    reason: string
  }

  export interface DecisionItem {
    server: string
    tool?: string
    decision: Decision
    confidence: number
    reason: string
    score: number
  }

  export interface SessionState {
    sessionID: string
    activeServers: string[]
    activeTools: string[]
    pinnedTools: string[]
    pinnedServers: string[]
    excluded: string[]
    history: Array<{ tool: string; server: string; ok: boolean; ms?: number; ts: number; intent?: string }>
    inFlight: string[]
    budgetTokens: number
    usedTokens: number
    lastUsed: Record<string, number>
    mode: Mode
  }

  export interface Metrics {
    selections: number
    correct: number
    falsePositives: number
    falseNegatives: number
    totalDiscoveryMs: number
    totalContextTokensBefore: number
    totalContextTokensAfter: number
    executions: number
    executionSuccess: number
  }

  const STOP = new Set(["the","a","an","to","of","and","or","for","in","on","with","this","that","is","are","be","it","do","me","my","de","do","da","no","na","em","e","o","as","os","um","uma","para","por","que","com","seu","sua","este","esta"])

  export function tokenize(text: string) {
    return (text || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9_\-]+/g)
      .filter(t => t.length > 1 && !STOP.has(t))
  }

  const uniq = <T>(xs: T[]) => [...new Set(xs)]
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

  export function estimateTokens(text: string) {
    if (!text) return 0
    return Math.ceil(text.length / 4)
  }

  export function toolCost(tool: ToolMeta) {
    if (typeof tool.costTokens === "number") return tool.costTokens
    return estimateTokens([tool.name, tool.description ?? "", JSON.stringify(tool.schema ?? {}), ...(tool.params ?? []), ...(tool.examples ?? [])].join(" "))
  }

  export function serverCost(server: ServerMeta) {
    return server.tools.reduce((s, t) => s + toolCost(t), 0)
  }

  export function buildIndex(servers: ServerMeta[]) {
    const docs: Array<{ tool: ToolMeta; server: ServerMeta; tokens: string[]; text: string }> = []
    for (const server of servers) {
      for (const tool of server.tools) {
        const text = [tool.name, tool.description ?? "", ...(tool.keywords ?? []), ...(tool.categories ?? []), ...(tool.params ?? []), ...(tool.examples ?? []), server.name, server.description ?? "", ...(server.tags ?? []), ...(server.categories ?? []), ...(server.capabilities ?? []), ...(server.languages ?? [])].join(" ")
        docs.push({ tool, server, tokens: tokenize(text), text })
      }
    }
    const df = new Map<string, number>()
    for (const d of docs) for (const t of uniq(d.tokens)) df.set(t, (df.get(t) ?? 0) + 1)
    const N = Math.max(1, docs.length)
    return { docs, df, N }
  }

  function bm25Score(queryTokens: string[], docTokens: string[], df: Map<string, number>, N: number) {
    if (queryTokens.length === 0 || docTokens.length === 0) return 0
    const tf = new Map<string, number>()
    for (const t of docTokens) tf.set(t, (tf.get(t) ?? 0) + 1)
    const avgdl = 20
    const k1 = 1.2
    const b = 0.75
    let score = 0
    for (const q of uniq(queryTokens)) {
      const f = tf.get(q) ?? 0
      if (!f) continue
      const n = df.get(q) ?? 0
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (docTokens.length / avgdl))))
    }
    return score
  }

  const INTENT_CAPS: Record<string, string[]> = {
    debug_code: ["filesystem", "code_search", "code_analysis", "terminal", "testing", "git"],
    code_edit: ["filesystem", "code_search", "code_edit", "git", "terminal"],
    research_docs: ["web_search", "browser", "docs", "filesystem"],
    db_analysis: ["database", "sql", "filesystem"],
    file_ops: ["filesystem", "code_search"],
    web_research: ["web_search", "browser", "http"],
    images: ["image", "vision", "media"],
    comms: ["chat", "email", "messaging"],
  }

  export function analyzeContext(signal: ContextSignal) {
    const text = [signal.text, ...(signal.actions ?? []), ...(signal.previousResults ?? [])].join(" ")
    const t = text.toLowerCase()
    const intent = signal.intent ?? detectIntent(t)
    const languages = signal.languages?.length ? signal.languages : detectLangs(t)
    const actions = signal.actions?.length ? signal.actions : detectActions(t)
    const capabilities = uniq([...(signal.capabilities ?? []), ...(INTENT_CAPS[intent] ?? []), ...actionsToCaps(actions)])
    return {
      intent,
      project: signal.project,
      languages,
      actions,
      required_capabilities: capabilities,
      conversation_phase: signal.phase ?? (actions.includes("edit") || actions.includes("fix") ? "implementation" : "discovery"),
      tokens: tokenize(text),
    }
  }

  function detectIntent(t: string) {
    if (/(debug|erro|error|fix|corrig|bug|stack|trace|falh)/.test(t)) return "debug_code"
    if (/(sql|database|banco|tabela|query|postgres|mysql|sqlite)/.test(t)) return "db_analysis"
    if (/(doc|documentation|docs|readme|api reference|pesquis|research)/.test(t)) return "research_docs"
    if (/(browser|web|site|http|url|scrap|navigate)/.test(t)) return "web_research"
    if (/(image|imagem|png|jpg|screenshot|vision)/.test(t)) return "images"
    if (/(arquivo|file|pasta|folder|diretorio|directory|find|localize|procure)/.test(t)) return "file_ops"
    if (/(edit|refactor|implement|create|write|modif|alter|add)/.test(t)) return "code_edit"
    return "debug_code"
  }
  function detectLangs(t: string) {
    const out: string[] = []
    if (/\bpython\b|\.py\b|pip\b/.test(t)) out.push("python")
    if (/\b(js|javascript|typescript|ts|node|npm|bun)\b|\.ts\b|\.js\b/.test(t)) out.push("javascript")
    if (/\brust\b|cargo\b|\.rs\b/.test(t)) out.push("rust")
    if (/\bgo\b|golang\b/.test(t)) out.push("go")
    return out
  }
  function detectActions(t: string) {
    const out: string[] = []
    if (/(search|find|locate|procure|encontre|localize|grep)/.test(t)) out.push("search")
    if (/(read|inspect|open|ver|ler|analis)/.test(t)) out.push("read")
    if (/(edit|fix|corrig|modif|alter|patch|refactor|write)/.test(t)) out.push("edit")
    if (/(run|test|execute|rodar|execut)/.test(t)) out.push("run")
    if (/(git|commit|diff|branch)/.test(t)) out.push("git")
    return out.length ? out : ["read"]
  }
  function actionsToCaps(actions: string[]) {
    const out: string[] = []
    if (actions.includes("search")) out.push("code_search", "filesystem")
    if (actions.includes("read")) out.push("filesystem")
    if (actions.includes("edit")) out.push("code_edit", "filesystem")
    if (actions.includes("run")) out.push("terminal", "testing")
    if (actions.includes("git")) out.push("git")
    return out
  }

  export function searchTools(servers: ServerMeta[], signal: ContextSignal, opts?: { limit?: number; embeddings?: Record<string, number[]> }) {
    const ctx = analyzeContext(signal)
    const index = buildIndex(servers)
    const q = uniq([...ctx.tokens, ...ctx.required_capabilities.flatMap(tokenize), ...ctx.languages.flatMap(tokenize)])
    const scored: ScoredTool[] = []
    for (const doc of index.docs) {
      const lexicalRaw = bm25Score(q, doc.tokens, index.df, index.N)
      const lexical = clamp01(lexicalRaw / 8)
      const semantic = semanticScore(q, doc.tokens, opts?.embeddings?.[doc.tool.server + ":" + doc.tool.name])
      const context = clamp01(contextScore(ctx, doc.server, doc.tool))
      const history = clamp01(((doc.tool.successCount ?? 0) - (doc.tool.failCount ?? 0) * 1.5 + (doc.server.usage ?? 0) * 0.1) / 10)
      const score = clamp01(lexical * 0.35 + semantic * 0.20 + context * 0.35 + history * 0.10)
      const reason = reasonFor(ctx, doc.server, doc.tool, { lexical, semantic, context, history })
      scored.push({ tool: doc.tool, score, lexical, semantic, context, history, reason })
    }
    scored.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    return { context: ctx, results: scored.slice(0, opts?.limit ?? 10) }
  }

  function semanticScore(qTokens: string[], docTokens: string[], embedding?: number[]) {
    // lexical-semantic fallback: overlap/jaccard when no embedding vector is provided.
    if (embedding && embedding.length) {
      // deterministic cheap vector similarity proxy from token hashes (no external model needed)
      const qv = tinyVec(qTokens)
      let dot = 0, na = 0, nb = 0
      for (let i = 0; i < qv.length; i++) { dot += qv[i] * embedding[i]; na += qv[i]*qv[i]; nb += embedding[i]*embedding[i] }
      return na && nb ? clamp01((dot / (Math.sqrt(na) * Math.sqrt(nb)) + 1) / 2) : 0
    }
    const a = new Set(qTokens)
    const b = new Set(docTokens)
    let inter = 0
    for (const t of a) if (b.has(t)) inter++
    const union = new Set([...a, ...b]).size || 1
    return clamp01(inter / union)
  }

  export function tinyVec(tokens: string[], dim = 64) {
    const v = new Array<number>(dim).fill(0)
    for (const t of tokens) {
      let h = 2166136261
      for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) }
      const idx = (h >>> 0) % dim
      v[idx] += 1
    }
    return v
  }

  function contextScore(ctx: ReturnType<typeof analyzeContext>, server: ServerMeta, tool: ToolMeta) {
    let s = 0
    const caps = new Set([...(server.capabilities ?? []), ...(tool.categories ?? [])].flatMap(tokenize))
    for (const need of ctx.required_capabilities) for (const tok of tokenize(need)) if (caps.has(tok)) s += 0.2
    for (const lang of ctx.languages) if ((server.languages ?? []).map(x=>x.toLowerCase()).includes(lang.toLowerCase())) s += 0.25
    const text = [tool.name, tool.description ?? "", server.name, ...(server.tags ?? []), ...(tool.keywords ?? [])].join(" ").toLowerCase()
    for (const a of ctx.actions) if (text.includes(a)) s += 0.1
    if (ctx.intent === "db_analysis" && /sql|database|postgres|mysql|sqlite/.test(text)) s += 0.4
    if (ctx.intent === "web_research" && /web|search|browser|http|doc/.test(text)) s += 0.35
    if (ctx.intent === "file_ops" && /file|filesystem|search|glob|grep/.test(text)) s += 0.35
    if (ctx.intent === "debug_code" && /file|git|terminal|test|python|code|search/.test(text)) s += 0.25
    return s
  }

  function reasonFor(ctx: ReturnType<typeof analyzeContext>, server: ServerMeta, tool: ToolMeta, parts: {lexical:number;semantic:number;context:number;history:number}) {
    const why: string[] = []
    if (parts.context >= 0.25) why.push(`matches intent ${ctx.intent}`)
    if (ctx.languages.length && (server.languages ?? []).some(l => ctx.languages.includes(l.toLowerCase()))) why.push(`language fit (${ctx.languages.join(",")})`)
    if (parts.lexical >= 0.2) why.push("lexical match")
    if (parts.semantic >= 0.2) why.push("semantic similarity")
    if (parts.history >= 0.2) why.push("good history")
    if (!why.length) why.push("low-signal match")
    return `${server.name}/${tool.name}: ${why.join(", ")}`
  }

  export function decide(input: {
    servers: ServerMeta[]
    signal: ContextSignal
    session: SessionState
    limit?: number
    budgetTokens?: number
  }) {
    const budget = input.budgetTokens ?? input.session.budgetTokens ?? 8000
    const { context, results } = searchTools(input.servers, input.signal, { limit: 100 })
    const active = new Set(input.session.activeServers)
    const pinned = new Set(input.session.pinnedServers)
    const excluded = new Set(input.session.excluded)
    const out: DecisionItem[] = []
    let used = 0

    // keep pinned
    for (const s of input.servers) {
      if (pinned.has(s.id) || pinned.has(s.name)) {
        used += serverCost(s)
        out.push({ server: s.name, decision: "PINNED", confidence: 1, reason: "Pinned by session/user", score: 1 })
      }
    }

    const pickedServers = new Set<string>()
    for (const r of results) {
      if (excluded.has(r.tool.name) || excluded.has(r.tool.server)) continue
      const server = input.servers.find(s => s.name === r.tool.server || s.id === r.tool.server)
      if (!server) continue
      if (server.permissions?.requiresApproval) {
        out.push({ server: server.name, tool: r.tool.name, decision: "REQUIRES_APPROVAL", confidence: r.score, reason: r.reason, score: r.score })
        continue
      }
      if (r.score < 0.15) {
        out.push({ server: server.name, tool: r.tool.name, decision: "DEFER", confidence: r.score, reason: "Low confidence: " + r.reason, score: r.score })
        continue
      }
      const serverTokens = serverCost(server)
      const already = pickedServers.has(server.name) || active.has(server.name) || pinned.has(server.name)
      if (!already && used + serverTokens > budget) {
        out.push({ server: server.name, tool: r.tool.name, decision: "DEFER", confidence: r.score, reason: "Budget exceeded", score: r.score })
        continue
      }
      if (!already) used += serverTokens
      pickedServers.add(server.name)
      out.push({ server: server.name, tool: r.tool.name, decision: active.has(server.name) ? "KEEP_ACTIVE" : "ACTIVATE", confidence: r.score, reason: r.reason, score: r.score })
      if (pickedServers.size >= (input.limit ?? 6)) break
    }

    for (const s of input.servers) {
      if (pinned.has(s.name) || pickedServers.has(s.name)) continue
      if (active.has(s.name)) {
        const inFlight = input.session.inFlight.some(x => x.startsWith(s.name + ":") || x === s.name)
        if (inFlight) {
          out.push({ server: s.name, decision: "KEEP_ACTIVE", confidence: 0.5, reason: "In-flight call; do not deactivate" , score: 0.5 })
        } else {
          out.push({ server: s.name, decision: "DEACTIVATE", confidence: 0.7, reason: "No longer relevant to current context", score: 0 })
        }
      }
    }

    // dedupe by server+tool keeping highest priority decision
    const rank: Record<Decision, number> = { PINNED: 6, KEEP_ACTIVE: 5, ACTIVATE: 4, REQUIRES_APPROVAL: 3, DEFER: 2, DEACTIVATE: 1 }
    const map = new Map<string, DecisionItem>()
    for (const item of out) {
      const k = item.server + "::" + (item.tool ?? "*")
      const prev = map.get(k)
      if (!prev || rank[item.decision] > rank[prev.decision] || (rank[item.decision] === rank[prev.decision] && item.confidence > prev.confidence)) map.set(k, item)
    }
    return { context, decisions: [...map.values()].sort((a,b)=>rank[b.decision]-rank[a.decision] || b.confidence-a.confidence), usedTokens: used, budgetTokens: budget }
  }

  export function createSession(sessionID: string, mode: Mode = "AUTO", budgetTokens = 8000): SessionState {
    return { sessionID, activeServers: [], activeTools: [], pinnedTools: [], pinnedServers: [], excluded: [], history: [], inFlight: [], budgetTokens, usedTokens: 0, lastUsed: {}, mode }
  }

  export function applyDecisions(session: SessionState, decisions: DecisionItem[], now = Date.now()) {
    const next: SessionState = { ...session, activeServers: [...session.activeServers], activeTools: [...session.activeTools], pinnedServers: [...session.pinnedServers], pinnedTools: [...session.pinnedTools], excluded: [...session.excluded], history: [...session.history], inFlight: [...session.inFlight], lastUsed: { ...session.lastUsed } }
    for (const d of decisions) {
      if (d.decision === "ACTIVATE" || d.decision === "KEEP_ACTIVE" || d.decision === "PINNED") {
        if (!next.activeServers.includes(d.server)) next.activeServers.push(d.server)
        if (d.tool && !next.activeTools.includes(d.tool)) next.activeTools.push(d.tool)
        next.lastUsed[d.server] = now
        if (d.tool) next.lastUsed[d.server + ":" + d.tool] = now
      }
      if (d.decision === "DEACTIVATE") {
        const inFlight = next.inFlight.some(x => x.startsWith(d.server + ":") || x === d.server)
        if (!inFlight && !next.pinnedServers.includes(d.server)) {
          next.activeServers = next.activeServers.filter(s => s !== d.server)
          next.activeTools = next.activeTools.filter(t => !t.startsWith(d.server + ":") && t !== d.tool)
        }
      }
    }
    return next
  }

  export function metricsInit(): Metrics {
    return { selections: 0, correct: 0, falsePositives: 0, falseNegatives: 0, totalDiscoveryMs: 0, totalContextTokensBefore: 0, totalContextTokensAfter: 0, executions: 0, executionSuccess: 0 }
  }

  export function recordSelection(m: Metrics, input: { expected: string[]; selected: string[]; beforeTokens: number; afterTokens: number; ms: number }) {
    const expected = new Set(input.expected)
    const selected = new Set(input.selected)
    let correct = 0
    for (const s of selected) { if (expected.has(s)) correct++; else m.falsePositives++ }
    for (const e of expected) { if (!selected.has(e)) m.falseNegatives++ }
    m.selections++
    m.correct += correct
    m.totalDiscoveryMs += input.ms
    m.totalContextTokensBefore += input.beforeTokens
    m.totalContextTokensAfter += input.afterTokens
  }

  export function precisionAtK(m: Metrics) {
    const denom = m.correct + m.falsePositives
    return denom ? m.correct / denom : 1
  }
  export function recallAtK(m: Metrics) {
    const denom = m.correct + m.falseNegatives
    return denom ? m.correct / denom : 1
  }

  // --- Persistence / Registry (file JSON, no DB migration) ---
  export interface Registry {
    version: 1
    updatedAt: number
    servers: ServerMeta[]
    hashes: Record<string, string>
    embeddings?: Record<string, number[]>
    metrics: Metrics
  }

  export function emptyRegistry(): Registry {
    return { version: 1, updatedAt: Date.now(), servers: [], hashes: {}, embeddings: {}, metrics: metricsInit() }
  }

  export function upsertServer(reg: Registry, server: ServerMeta) {
    const i = reg.servers.findIndex(s => s.id === server.id || s.name === server.name)
    const next = { ...server, status: server.status ?? "registered" }
    if (i >= 0) reg.servers[i] = { ...reg.servers[i], ...next, tools: next.tools.length ? next.tools : reg.servers[i].tools }
    else reg.servers.push(next)
    reg.updatedAt = Date.now()
    return reg
  }

  export function markServerStatus(reg: Registry, name: string, status: ServerMeta["status"]) {
    const s = reg.servers.find(x => x.name === name || x.id === name)
    if (s) { s.status = status; reg.updatedAt = Date.now() }
    return reg
  }

  export function setServerHash(reg: Registry, name: string, hash: string) {
    const prev = reg.hashes[name]
    reg.hashes[name] = hash
    reg.updatedAt = Date.now()
    return { changed: prev !== undefined && prev !== hash, prev }
  }

  export function indexServerFromTools(name: string, tools: Array<{name:string;description?:string;inputSchema?:unknown}>, meta?: Partial<ServerMeta>): ServerMeta {
    const mapped: ToolMeta[] = tools.map(t => ({
      name: t.name,
      server: name,
      description: t.description,
      schema: t.inputSchema,
      keywords: tokenize([t.name, t.description ?? ""].join(" ")).slice(0, 20),
      categories: meta?.capabilities ?? [],
      params: Object.keys(((t.inputSchema as any)?.properties ?? {})),
      costTokens: estimateTokens([t.name, t.description ?? "", JSON.stringify(t.inputSchema ?? {})].join(" ")),
    }))
    return {
      id: name, name, description: meta?.description, categories: meta?.categories, tags: meta?.tags,
      languages: meta?.languages, capabilities: meta?.capabilities, tools: mapped,
      status: meta?.status ?? "connected", hash: meta?.hash, permissions: meta?.permissions,
    }
  }

  export function invalidateEmbeddings(reg: Registry, server?: string) {
    if (!reg.embeddings) return reg
    if (!server) { reg.embeddings = {}; return reg }
    for (const k of Object.keys(reg.embeddings)) if (k.startsWith(server + ":")) delete reg.embeddings[k]
    return reg
  }

  export function catalogOnly(servers: ServerMeta[]) {
    return servers.map(s => ({ id: s.id, name: s.name, description: s.description, status: s.status, toolCount: s.tools.length, capabilities: s.capabilities ?? [], tags: s.tags ?? [] }))
  }

  export function compactSchema(schema: unknown, maxDepth = 2, depth = 0): unknown {
    if (depth > maxDepth || schema === null || schema === undefined) return undefined
    if (typeof schema !== "object") return schema
    if (Array.isArray(schema)) return depth >= maxDepth ? ["..."] : schema.slice(0, 10).map(v => compactSchema(v, maxDepth, depth+1))
    const o = schema as Record<string, unknown>
    const keep = ["type","description","properties","required","items","enum","oneOf","anyOf","format"]
    const out: Record<string, unknown> = {}
    for (const k of keep) if (k in o) {
      if (k === "properties" && typeof o[k] === "object" && o[k]) {
        const props = o[k] as Record<string, unknown>
        const entries = Object.entries(props).slice(0, 20)
        out[k] = Object.fromEntries(entries.map(([pk,pv]) => [pk, compactSchema(pv, maxDepth, depth+1)]))
      } else if (k === "items") out[k] = compactSchema(o[k], maxDepth, depth+1)
      else out[k] = o[k]
    }
    return out
  }

  export function decideForSession(input: {
    registry: Registry
    session: SessionState
    signal: ContextSignal
    limit?: number
    budgetTokens?: number
  }) {
    const res = decide({ servers: input.registry.servers, session: input.session, signal: input.signal, limit: input.limit, budgetTokens: input.budgetTokens })
    const next = applyDecisions(input.session, res.decisions)
    next.usedTokens = res.usedTokens
    return { ...res, session: next }
  }

}
