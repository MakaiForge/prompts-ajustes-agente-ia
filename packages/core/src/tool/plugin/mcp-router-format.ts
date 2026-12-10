import { Schema } from "effect"
import type { Mcp } from "../../mcp/index.js"
import { Permission } from "../../permission.js"
import { Token } from "../../util/token.js"
import { McpTool } from "../mcp.js"

export interface CatalogEntry {
  readonly server: string
  readonly status?: unknown
  readonly summary?: string
  readonly summaryWhen?: string
  readonly codemode?: boolean
}

export const ServersInput = Schema.Struct({
  servers: Schema.Array(Schema.String).annotate({
    description: "Server names exactly as listed by mcp_status.",
  }),
})

export const FocusInput = Schema.Struct({
  keep: Schema.Array(Schema.String).annotate({
    description: "MCP servers relevant to this task. Every other server is deactivated for this conversation.",
  }),
  reason: Schema.optional(Schema.String).annotate({
    description: "Short reason shown to the user when servers are deactivated.",
  }),
})

export const SuggestInput = Schema.Struct({
  topic: Schema.String.annotate({
    description:
      "Topic to get MCP suggestions for (e.g., 'reverse engineering binaries', 'TTS text-to-speech', 'debugging Electron app')",
  }),
})

export const estimateTool = (tool: Mcp.Tool) =>
  Token.estimate(tool.name + (tool.description ?? "") + JSON.stringify(tool.inputSchema ?? {}))

export const cost = (tokens: number) => (tokens >= 1_000 ? `${(tokens / 1_000).toFixed(1)}k` : `${tokens}`)
export const count = (tools: number) => `${tools} ${tools === 1 ? "tool" : "tools"}`

export const line = (entry: CatalogEntry, tools: ReadonlyArray<Mcp.Tool>, active: boolean) => {
  const owned = tools.filter((tool) => tool.server === entry.server)
  const head = `- ${entry.server} [${active ? "on" : "off"}, ${count(owned.length)}, ~${cost(owned.reduce((sum, tool) => sum + estimateTool(tool), 0))} tokens]`
  const summary = entry.summary ? ` — ${entry.summary}` : ""
  const when = entry.summaryWhen ? `\n    Activate when: ${entry.summaryWhen}` : ""
  return `${head}${summary}${when}`
}

export const isActive = (
  server: string,
  tools: ReadonlyArray<Mcp.Tool>,
  permissions: Permission.Ruleset,
  canExecute: boolean,
) => {
  const owned = tools.filter((tool) => tool.server === server)
  if (owned.length === 0) return false
  if (owned[0].codemode !== false && !canExecute) return false
  return owned.some(
    (tool) => Permission.evaluate(McpTool.name(tool.server, tool.name), "*", permissions).effect !== "deny",
  )
}

export const statusOf = (servers: ReadonlyArray<Mcp.ServerInfo>, server: string) =>
  servers.find((entry) => entry.name === server)?.status.status

export type RouterIntent =
  | "code_read"
  | "code_write"
  | "debug_runtime"
  | "re_static"
  | "wine_exec"
  | "gf_gameplay"
  | "i18n"
  | "install"
  | "browser"
  | "planning"
  | "session_mgmt"
  | "system_diag"
  | "unknown"

export type McpServerProfile = {
  summary: string
  summarizeWhen: string
  contextKeywords: string[]
  relatedTo?: string[]
  /** Estimated token cost of exposing this server's tools/definitions in a request. */
  tokenCost: number
  /** Relative importance when the intent matches (0..1). */
  priority: number
  /** Intents that commonly need this server. */
  intents: RouterIntent[]
}

export const MCP_TOKEN_BUDGETS = {
  cheap: 3_000,
  normal: 8_000,
  heavy: 16_000,
  unlimited: Number.POSITIVE_INFINITY,
} as const

export type McpBudgetTier = keyof typeof MCP_TOKEN_BUDGETS

/** MCP Context/Cost Index - used for suggestion, ranking and budget-aware activation. */
export const MCP_CONTEXT: Record<string, McpServerProfile> = {
  aleph: {
    summary: "Large projects: 30+ tools for recursive context, search, code and actions.",
    summarizeWhen: "When researching large codebases, long investigations or when needing to load context without bloating the prompt.",
    contextKeywords: ["codebase", "project", "file", "folder", "directory", "search", "recursive", "large", "investigation", "repositorio", "repositório", "modulos", "módulos", "referencias", "referências", "recursivamente", "recursivo", "investigação", "investigacao", "mapear", "mapeie", "grande"],
    relatedTo: ["fork-tools", "makaicode-tools"],
    tokenCost: 5000,
    priority: 0.8,
    intents: ["code_read", "code_write"],
  },
  computer: {
    summary: "Desktop and browser already open: mouse, keyboard, screenshot, windows.",
    summarizeWhen: "When the request needs the running desktop or an already open browser.",
    contextKeywords: ["desktop", "browser", "open", "screenshot", "window", "mouse", "keyboard", "gui"],
    relatedTo: ["web-tools"],
    tokenCost: 902,
    priority: 0.4,
    intents: ["browser"],
  },
  "electron-tools": {
    summary: "Electron: project status, Forge (start/package/make), CDP and evaluate JavaScript.",
    summarizeWhen: "When developing, packaging or debugging an Electron app.",
    contextKeywords: ["electron", "forge", "package", "make", "publish", "cdp", "javascript", "renderer", "main process"],
    relatedTo: ["forge-tools", "web-tools"],
    tokenCost: 708,
    priority: 0.6,
    intents: ["browser", "code_write", "debug_runtime"],
  },
  "forge-tools": {
    summary: "Makai Forge: status, doctor, dev, build, check, DBs, RPC Python and logs.",
    summarizeWhen: "When developing the Makai Forge app.",
    contextKeywords: ["forge", "make", "build", "database", "rpc", "python", "forge-tools", "catalog"],
    relatedTo: ["electron-tools", "makaicode-tools"],
    tokenCost: 1000,
    priority: 0.55,
    intents: ["install", "code_write", "session_mgmt"],
  },
  "fork-tools": {
    summary: "Fork catalog: Ghidra scripts, ImHex patterns, plugins and ollama tools.",
    summarizeWhen: "When the request is about Ghidra/ImHex/plugin assets embedded in the fork.",
    contextKeywords: ["ghidra", "imhex", "plugin", "ollama", "fork", "hexpat", "script", "scripts", "audit", "auditoria", "parser", "shell", "ferramentas do fork", "catalogo do fork", "catálogo do fork"],
    relatedTo: ["ghidra", "rea"],
    tokenCost: 583,
    priority: 0.65,
    intents: ["re_static", "code_read"],
  },
  gdb: {
    summary: "GDB Debugger: sessions, breakpoints, step, memory, threads and binary inspection.",
    summarizeWhen: "To debug programs, analyze crashes, breakpoints, memory and step-by-step execution.",
    contextKeywords: ["debug", "gdb", "breakpoint", "memory", "thread", "crash", "binary", "segfault", "core dump", "backtrace"],
    relatedTo: ["ghidra", "rea", "linux"],
    tokenCost: 10100,
    priority: 0.9,
    intents: ["debug_runtime", "re_static"],
  },
  "gf-tools": {
    summary: "GrandFantasia: stores, NPCs, items, .pck/.nif/.fsm, maps and alchemy.",
    summarizeWhen: "When the request mentions GrandFantasia, Server_Dokers or client data.",
    contextKeywords: ["grandfantasia", "gf", "pck", "nif", "fsm", "map", "npc", "item", "alchemy", "server_dokers"],
    relatedTo: ["traducao"],
    tokenCost: 551,
    priority: 0.9,
    intents: ["gf_gameplay"],
  },
  ghidra: {
    summary: "Ghidra GUI: functions, classes, strings, decompilation and renaming in open program.",
    summarizeWhen: "When you need interactive Ghidra (GhidraMCP plugin) with an open program.",
    contextKeywords: ["ghidra", "decompile", "function", "reverse", "engineering", "binary", "disassemble", "rename"],
    relatedTo: ["fork-tools", "gdb", "rea"],
    tokenCost: 2400,
    priority: 0.85,
    intents: ["re_static"],
  },
  gsd: {
    summary: "GSD: commands, phases and state .planning for long projects.",
    summarizeWhen: "To conduct a project by phases, query/write state and invoke GSD commands.",
    contextKeywords: ["gsd", "phase", "planning", "project", "state", "roadmap", "planejar", "planejamento", "fases", "fase", ".planning"],
    relatedTo: ["makaicode-tools"],
    tokenCost: 222,
    priority: 0.5,
    intents: ["planning"],
  },
  linux: {
    summary: "Linux: processes, systemd services, network, disk, logs and diagnostics.",
    summarizeWhen: "Use to inspect the Linux system, services, processes, ports, logs and machine health.",
    contextKeywords: ["linux", "system", "process", "network", "disk", "service", "systemd", "log", "journal", "port", "pcp"],
    relatedTo: ["system-tools", "gdb"],
    tokenCost: 3800,
    priority: 0.7,
    intents: ["debug_runtime", "system_diag", "wine_exec"],
  },
  "makaicode-tools": {
    summary: "MakaiCode: binary version and build information.",
    summarizeWhen: "Use when the request is about the MakaiCode build itself or its version.",
    contextKeywords: ["makai", "makaicode", "build", "version", "binary", "bundle", "trailer", "compaction"],
    relatedTo: ["forge-tools"],
    tokenCost: 155,
    priority: 0.6,
    intents: ["session_mgmt", "code_read"],
  },
  rea: {
    summary: "REA (Reverse Engineer Anything): 240 tools for reverse engineering binaries, packages, firmware, browser/runtime targets, and artifact analysis.",
    summarizeWhen: "For reverse engineering binaries, packages, firmware, browser/runtime targets, and artifact analysis in makai_coder.",
    contextKeywords: ["reverse", "engineer", "binary", "firmware", "package", "artifact", "analysis", "pe", "elf", "apk"],
    relatedTo: ["ghidra", "fork-tools", "gdb"],
    tokenCost: 68500,
    priority: 0.95,
    intents: ["re_static", "debug_runtime"],
  },
  "makai-forger-download": {
    summary: "Makai Forge: URL probe, speed, torrent, hash and backends.",
    summarizeWhen: "Use when diagnosing downloads.",
    contextKeywords: ["download", "torrent", "speed", "probe", "hash", "backend", "url", "magnet"],
    relatedTo: ["forge-tools"],
    tokenCost: 500,
    priority: 0.55,
    intents: ["install"],
  },
  "makai-forger-proton": {
    summary: "Makai Forge: forks and releases of Proton and recommendation by game.",
    summarizeWhen: "Use to choose the Proton version for a game.",
    contextKeywords: ["proton", "wine", "game", "linux gaming", "steam", "compatibility", "compatibilidade", "versao do proton", "versão do proton"],
    relatedTo: ["wine-tools", "makai-forger-system"],
    tokenCost: 972,
    priority: 0.7,
    intents: ["wine_exec", "install"],
  },
  "makai-forger-system": {
    summary: "Makai Forge: CPU/GPU/RAM specs and game hardware compatibility.",
    summarizeWhen: "Use to check hardware requirements for a game.",
    contextKeywords: ["hardware", "gpu", "cpu", "ram", "compatibility", "specs", "requirements", "compatibilidade", "requisitos", "jogo", "game"],
    relatedTo: ["makai-forger-proton", "system-tools"],
    tokenCost: 324,
    priority: 0.55,
    intents: ["install", "system_diag"],
  },
  "system-tools": {
    summary: "System: CPU, memory, disk, network and processes.",
    summarizeWhen: "Use for questions about machine resources and processes.",
    contextKeywords: ["system", "cpu", "memory", "disk", "network", "process", "usage", "ram"],
    relatedTo: ["linux"],
    tokenCost: 257,
    priority: 0.45,
    intents: ["system_diag"],
  },
  traducao: {
    summary: "Translation of Makai.dll (GrandFantasia): C, Python pipeline, .ini Big5 and TSV.",
    summarizeWhen: "Use when the request involves translating or verifying strings from Makai.dll.",
    contextKeywords: ["traducao", "tradução", "translation", "makai dll", "grandfantasia", "pt-br", "ptbr", "portugues", "português", "ini", "big5", "tsv"],
    relatedTo: ["gf-tools"],
    tokenCost: 586,
    priority: 0.9,
    intents: ["i18n", "gf_gameplay"],
  },
  "web-tools": {
    summary: "Browser: DeepInfra web via CDP/Python, Playwright, screenshots, console, network and E2E.",
    summarizeWhen: "Use to send/read in DeepInfra web via CDP, browser automation, screenshot or E2E tests.",
    contextKeywords: ["browser", "web", "playwright", "cdp", "screenshot", "e2e", "http", "https", "url", "site"],
    relatedTo: ["computer", "electron-tools"],
    tokenCost: 1200,
    priority: 0.65,
    intents: ["browser"],
  },
  "code-quality": {
    summary: "Code quality: lint, format, typecheck and review helpers for the fork's packages.",
    summarizeWhen: "Use when linting, formatting, typechecking or reviewing code changes.",
    contextKeywords: ["lint", "format", "typecheck", "review", "qualidade", "code quality", "refactor", "refatorar"],
    relatedTo: ["fork-tools"],
    tokenCost: 900,
    priority: 0.5,
    intents: ["code_write", "code_read"],
  },
  "web-dev": {
    summary: "Web development: build, preview and inspect the fork's web app and UI.",
    summarizeWhen: "Use when developing, building or debugging the web app or UI.",
    contextKeywords: ["web", "frontend", "css", "react", "vite", "component", "componente", "ui"],
    relatedTo: ["web-tools", "electron-tools"],
    tokenCost: 1100,
    priority: 0.55,
    intents: ["code_write", "browser"],
  },
  "port-tools": {
    summary: "Game porting: relink executables for the host (AnyPS5) and static-recompile PS1 executables to C (PSXRecomp).",
    summarizeWhen: "Use when porting a game between platforms, relinking an executable or recompiling a PS1/PSX binary.",
    contextKeywords: ["port", "portar", "porte", "relink", "relinker", "recomp", "recompile", "recompilar", "ps1", "psx", "playstation", "native", "nativo", "elf", "pe"],
    relatedTo: ["wine-tools", "rea", "ghidra"],
    tokenCost: 600,
    priority: 0.8,
    intents: ["wine_exec", "re_static"],
  },
  "wine-tools": {
    summary: "Wine/Proton/umu: detect, prefixes, exec, ProtonTricks, Winetricks and compatibility lookup.",
    summarizeWhen: "Use to run or diagnose Windows apps and games on Linux.",
    contextKeywords: ["wine", "proton", "umu", "windows", "linux gaming", "tricks", "prefix", "exe", "winetricks", "protontricks"],
    relatedTo: ["makai-forger-proton", "gf-tools"],
    tokenCost: 858,
    priority: 0.9,
    intents: ["wine_exec", "debug_runtime"],
  },
}

const INTENT_RULES: Array<{ intent: RouterIntent; patterns: RegExp[]; weight: number }> = [
  { intent: "re_static", patterns: [/decompil/i, /ghidra/i, /\brea\b/i, /\breverse\b/i, /engenharia reversa/i, /bin[áa]rio/i, /\belf\b/i, /\bpe\b/i, /firmware/i, /disassembl/i], weight: 1 },
  { intent: "debug_runtime", patterns: [/breakpoint/i, /segfault/i, /core dump/i, /\bgdb\b/i, /crash/i, /memory leak/i, /backtrace/i, /stack trace/i, /depur/i], weight: 1 },
  { intent: "wine_exec", patterns: [/wine/i, /\.exe\b/i, /proton/i, /prefix/i, /umu/i, /winetricks/i], weight: 1 },
  { intent: "gf_gameplay", patterns: [/\bnpc\b/i, /grandfantasia/i, /\bgf\b/i, /\.pck\b/i, /\.nif\b/i, /\.fsm\b/i, /server_dokers/i], weight: 1 },
  { intent: "i18n", patterns: [/tradu[çcz]/i, /tradut/i, /translation/i, /ingl[eê]s/i, /makai\.dll/i, /string table/i, /locale/i, /\bini\b/i, /big5/i], weight: 1 },
  { intent: "install", patterns: [/download/i, /instal[ae]/i, /vers[ãa]o/i, /recomenda/i, /compatibil/i, /requisit/i], weight: 0.9 },
  { intent: "browser", patterns: [/https?:\/\//i, /navegador/i, /playwright/i, /\bcdp\b/i, /screenshot/i, /\be2e\b/i, /browser/i], weight: 0.85 },
  { intent: "system_diag", patterns: [/\bcpu\b/i, /\bram\b/i, /mem[óo]ria/i, /disco/i, /disk/i, /process/i, /systemd/i, /servi[çc]o/i, /\bportas?\b/i, /network/i, /\blogs?\b/i, /journal/i, /monitor/i, /sistema/i], weight: 0.8 },
  { intent: "planning", patterns: [/planeja/i, /planejar/i, /\bfases?\b/i, /roadmap/i, /\bgsd\b/i, /\.planning\b/i, /pr[óo]ximos passos/i, /estado do projeto/i], weight: 0.75 },
  { intent: "code_write", patterns: [/refator/i, /implement/i, /cri[ae]r?\b/i, /\bfix\b/i, /corrig/i, /editar/i, /patch/i, /commit/i, /build/i, /compil/i], weight: 0.85 },
  { intent: "code_read", patterns: [/explica/i, /o que faz/i, /onde est[áa]/i, /busca/i, /procura/i, /leia/i, /\bgrep\b/i, /encontre/i], weight: 0.7 },
  { intent: "session_mgmt", patterns: [/sess[ãa]o/i, /worktree/i, /mcp/i, /modelo/i, /model/i, /makaicode/i], weight: 0.6 },
]

export function classifyIntent(text: string, recentTurns: string[] = []): RouterIntent[] {
  const hay = `${text} ${recentTurns.slice(-3).join(" ")}`.trim()
  if (!hay) return ["unknown"]
  const hits = INTENT_RULES.map((r) => ({
    intent: r.intent,
    score: r.patterns.filter((p) => p.test(hay)).length * r.weight,
  }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
  return hits.length ? hits.map((h) => h.intent) : ["unknown"]
}

export function pickMcpBudget(intents: RouterIntent[], override?: McpBudgetTier): number {
  if (override) return MCP_TOKEN_BUDGETS[override]
  if (intents.some((i) => i === "debug_runtime" || i === "re_static")) return MCP_TOKEN_BUDGETS.heavy
  if (intents.some((i) => i === "i18n" || i === "gf_gameplay" || i === "planning" || i === "system_diag")) return MCP_TOKEN_BUDGETS.cheap
  return MCP_TOKEN_BUDGETS.normal
}

export type RankedMcpSuggestion = {
  server: string
  score: number
  tokenCost: number
  priority: number
  intents: RouterIntent[]
  reason: string
  selected: boolean
}

export function rankMcpSuggestions(topic: string, opts?: {
  maxResults?: number
  budget?: number | McpBudgetTier
  intents?: RouterIntent[]
  allowed?: readonly string[]
}): { intents: RouterIntent[]; budget: number; selectedTokens: number; suggestions: RankedMcpSuggestion[] } {
  const lowerTopic = topic.toLowerCase()
  const intents = opts?.intents?.length ? opts.intents : classifyIntent(topic)
  const budget = typeof opts?.budget === "number" ? opts.budget : pickMcpBudget(intents, opts?.budget)
  const allowed = opts?.allowed ? new Set(opts.allowed) : undefined

  const matchKw = (kw: string) => {
    const k = kw.toLowerCase()
    if (k.includes(" ")) return lowerTopic.includes(k)
    // Any single word matches as a whole word: substrings caused false positives (window in windows,
    // port in portar, java in javascript), activating unrelated servers and wasting the budget.
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    return new RegExp(`(^|[^a-z0-9áàâãéèêíïóôõöúçñ])${esc}([^a-z0-9áàâãéèêíïóôõöúçñ]|$)`, "i").test(lowerTopic)
  }

  type ScoredMcp = RankedMcpSuggestion & { keywordCount: number }
  const scored = Object.entries(MCP_CONTEXT)
    .filter(([server]) => !allowed || allowed.has(server))
    .map(([server, data]) => {
      const keywordMatches = data.contextKeywords.filter(matchKw)
      const intentHits = intents.filter((i) => data.intents.includes(i))
      if (keywordMatches.length === 0 && intentHits.length === 0) return undefined
      const keywordScore = keywordMatches.length * 10
      const intentScore = intentHits.reduce((acc, intent, idx) => {
        const rank = intents.indexOf(intent)
        return acc + 1 / ((rank >= 0 ? rank : idx) + 1)
      }, 0) * 8
      const score = (keywordScore + intentScore) * (0.5 + data.priority / 2)
      const reasonParts = [
        keywordMatches.length ? `keywords=${keywordMatches.slice(0, 4).join(",")}` : undefined,
        intentHits.length ? `intents=${intentHits.join(",")}` : undefined,
      ].filter(Boolean)
      return { server, score, tokenCost: data.tokenCost, priority: data.priority, intents: data.intents, reason: reasonParts.join("; ") || "match", selected: false, keywordCount: keywordMatches.length }
    })
    .filter((x): x is ScoredMcp => !!x)
    .sort((a, b) => b.score - a.score || a.tokenCost - b.tokenCost)

  const keywordSpecific = scored.filter((item) => item.keywordCount > 0)
  const ranked = keywordSpecific.length > 0 ? keywordSpecific : scored

  let used = 0
  for (const s of ranked) {
    if (used + s.tokenCost <= budget) {
      s.selected = true
      used += s.tokenCost
    }
  }

  const maxResults = opts?.maxResults ?? 8
  return { intents, budget, selectedTokens: used, suggestions: ranked.slice(0, maxResults) }
}

/** Gets MCP servers relevant to a specific topic (backward-compatible). */
export function getMCPsForTopic(topic: string, maxResults = 5): string[] {
  return rankMcpSuggestions(topic, { maxResults, budget: MCP_TOKEN_BUDGETS.heavy }).suggestions
    .filter((s) => s.selected || s.score > 0)
    .slice(0, maxResults)
    .map((s) => s.server)
}
