#!/usr/bin/env bun
/**
 * dev-intel MCP (Makai fork) — Development Intelligence (real, local-first).
 * Read-only over project files; writes ONLY under MAKAICODE_DATA_DIR/dev-intel/ (memory/learning).
 * Never claims a fix without evidence. Diagnostics run local tools with timeout.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, appendFileSync } from "node:fs"
import path from "node:path"
import os from "node:os"
import { spawnSync } from "node:child_process"
import readline from "node:readline"
import { createHash } from "node:crypto"

type JsonObject = Record<string, unknown>
type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }
const text = (body: unknown): ToolResult => ({ content: [{ type: "text", text: typeof body === "string" ? body : JSON.stringify(body, null, 2) }] })
const fail = (msg: string): ToolResult => ({ content: [{ type: "text", text: msg }], isError: true })
const isObj = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v)

const DATA = process.env.MAKAICODE_DATA_DIR
  ? path.resolve(process.env.MAKAICODE_DATA_DIR)
  : path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
const STORE = path.join(DATA, "dev-intel")

const tools = [
  { name: "dev_audit_project", description: "Inventário técnico de um repo (linguagens, manifests, agentes/MCPs, git, TODOs). Read-only.", inputSchema: { type: "object", properties: { root: { type: "string", description: "Raiz do projeto (absoluto ou relativo)" } }, required: ["root"] } },
  { name: "dev_repo_map", description: "Mapa estrutural: arquivos por extensão, símbolos (funções/classes/types) via ripgrep, imports. Read-only.", inputSchema: { type: "object", properties: { root: { type: "string" }, max_files: { type: "number" } }, required: ["root"] } },
  { name: "dev_search_code", description: "Busca textual no repo (ripgrep/grep) com limite. Read-only.", inputSchema: { type: "object", properties: { root: { type: "string" }, pattern: { type: "string" }, glob: { type: "string" }, max: { type: "number" } }, required: ["root", "pattern"] } },
  { name: "dev_search_symbols", description: "Localiza definições de símbolos (function/class/type/def) via ripgrep. Read-only.", inputSchema: { type: "object", properties: { root: { type: "string" }, name: { type: "string" }, max: { type: "number" } }, required: ["root", "name"] } },
  { name: "dev_diagnostics", description: "Executa analisadores disponíveis (ruff, pyright, eslint, biome, semgrep, tsc --noEmit, git status) com timeout. Reporta faltantes; não afirma correção.", inputSchema: { type: "object", properties: { root: { type: "string" }, files: { type: "array", items: { type: "string" } }, timeout_ms: { type: "number" } }, required: ["root"] } },
  { name: "dev_fix_preview", description: "Gera preview de diff unificado para uma substituição proposta (NÃO aplica).", inputSchema: { type: "object", properties: { file: { type: "string" }, old: { type: "string" }, new: { type: "string" } }, required: ["file", "old", "new"] } },
  { name: "dev_memory_put", description: "Grava registro de memória persistente (project/knowledge/session/preference) em JSONL sob MAKAICODE_DATA_DIR/dev-intel/memory/.", inputSchema: { type: "object", properties: { project: { type: "string" }, category: { type: "string", enum: ["project","knowledge","session","learning","preference"] }, key: { type: "string" }, value: { type: "string" }, source: { type: "string" } }, required: ["project", "category", "key", "value"] } },
  { name: "dev_memory_get", description: "Lê registros por key (último vence) em uma categoria/projeto.", inputSchema: { type: "object", properties: { project: { type: "string" }, category: { type: "string" }, key: { type: "string" } }, required: ["project", "category", "key"] } },
  { name: "dev_memory_list", description: "Lista registros de memória (categoria/projeto) limitados.", inputSchema: { type: "object", properties: { project: { type: "string" }, category: { type: "string" }, limit: { type: "number" } }, required: ["project", "category"] } },
  { name: "dev_memory_search", description: "Busca textual em registros de memória de um projeto.", inputSchema: { type: "object", properties: { project: { type: "string" }, query: { type: "string" }, limit: { type: "number" } }, required: ["project", "query"] } },
  { name: "dev_learning_record", description: "Registra tentativa/correção com evidência (nunca marca 'confirmed' sem evidence).", inputSchema: { type: "object", properties: { project: { type: "string" }, problem: { type: "string" }, attempt: { type: "string" }, result: { type: "string", enum: ["proposed","accepted","rejected","failed","confirmed"] }, evidence: { type: "string" } }, required: ["project", "problem", "attempt", "result"] } },
  { name: "dev_learning_list", description: "Lista registros de aprendizagem de um projeto.", inputSchema: { type: "object", properties: { project: { type: "string" }, limit: { type: "number" } }, required: ["project"] } },
  { name: "dev_tool_registry", description: "Lista MCPs/catalogo/índices conhecidos e payloads instalados (read-only).", inputSchema: { type: "object", properties: { root: { type: "string" } } } },
  { name: "dev_tool_status", description: "Verifica presença de ferramentas dev comuns no PATH (rg, git, bun, node, python3, ruff, pyright, eslint, biome, semgrep, tree-sitter).", inputSchema: { type: "object", properties: {} } },
]

const safeRoot = (p: string) => {
  const r = path.resolve(String(p || "."))
  if (!existsSync(r)) throw new Error("root nao existe: " + r)
  const st = statSync(r)
  if (!st.isDirectory()) throw new Error("root nao e diretorio: " + r)
  return r
}
const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "\n...[truncated " + (s.length - n) + " chars]" : s)
const sh = (cmd: string, args: string[], cwd?: string, timeout = 30000) => {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", timeout, maxBuffer: 2 * 1024 * 1024 })
  return { cmd: [cmd, ...args].join(" "), code: r.status, signal: r.signal, stdout: (r.stdout || "").trim(), stderr: (r.stderr || "").trim(), error: r.error?.message }
}
const has = (cmd: string) => sh(process.platform === "win32" ? "where" : "which", [cmd]).code === 0
const ensureDir = (p: string) => mkdirSync(p, { recursive: true })

function walkFiles(root: string, limit = 4000) {
  const out: string[] = []
  const skip = new Set([".git", "node_modules", "dist", "build", ".next", ".turbo", "__pycache__", ".cache", "target"])
  const stack = [root]
  while (stack.length && out.length < limit) {
    const d = stack.pop()!
    let ents: any[] = []
    try { ents = readdirSync(d, { withFileTypes: true }) as any[] } catch { continue }
    for (const e of ents) {
      if (e.name.startsWith(".DS_Store")) continue
      const p = path.join(d, e.name)
      if (e.isDirectory()) { if (!skip.has(e.name)) stack.push(p) }
      else if (e.isFile()) out.push(p)
      if (out.length >= limit) break
    }
  }
  return out
}

function rg(root: string, pattern: string, glob?: string, max = 100) {
  if (has("rg")) {
    const args = ["--no-heading", "--line-number", "--max-count", String(max), pattern, root]
    if (glob) args.splice(1, 0, "--glob", glob)
    const r = sh("rg", args, root, 20000)
    return { tool: "rg", ...r, lines: (r.stdout || "").split("\n").filter(Boolean).slice(0, max) }
  }
  const r = sh("grep", ["-R", "-n", "-m", String(max), pattern, root], root, 20000)
  return { tool: "grep", ...r, lines: (r.stdout || "").split("\n").filter(Boolean).slice(0, max) }
}

function readJsonSafe(p: string) { try { return JSON.parse(readFileSync(p, "utf8")) } catch { return null } }
function memDir(project: string, category: string) { return path.join(STORE, "memory", encodeURIComponent(project), category) }
function memFile(project: string, category: string) { ensureDir(memDir(project, category)); return path.join(memDir(project, category), "records.jsonl") }
function learnFile(project: string) { const d = path.join(STORE, "learning", encodeURIComponent(project)); ensureDir(d); return path.join(d, "records.jsonl") }
function readJsonl(file: string, limit = 200) {
  if (!existsSync(file)) return []
  const lines = readFileSync(file, "utf8").split("\n").filter(Boolean)
  const out: any[] = []
  for (const ln of lines.slice(-limit)) { try { out.push(JSON.parse(ln)) } catch {} }
  return out
}
function unifiedDiff(file: string, before: string, after: string) {
  const a = before.split("\n")
  const b = after.split("\n")
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length-1-j] === b[b.length-1-j]) j++
  const aMid = a.slice(i, a.length - j)
  const bMid = b.slice(i, b.length - j)
  const ctxA = a.slice(Math.max(0, i-3), i)
  const ctxB = a.slice(a.length-j, Math.min(a.length, a.length-j+3))
  const lines = ["--- a/" + file, "+++ b/" + file, "@@ -"+(i+1)+","+ (aMid.length+ctxA.length+ctxB.length) +" +"+(i+1)+","+(bMid.length+ctxA.length+ctxB.length)+" @@"]
  for (const l of ctxA) lines.push(" "+l)
  for (const l of aMid) lines.push("-"+l)
  for (const l of bMid) lines.push("+"+l)
  for (const l of ctxB) lines.push(" "+l)
  return lines.join("\n")
}
async function handle(name: string, args: JsonObject): Promise<ToolResult> {
  switch (name) {
    case "dev_audit_project": {
      const root = safeRoot(String(args.root))
      const files = walkFiles(root, 5000)
      const byExt: Record<string, number> = {}
      for (const f of files) { const e = path.extname(f) || "(none)"; byExt[e] = (byExt[e]||0)+1 }
      const manifests = ["package.json","pyproject.toml","Cargo.toml","go.mod","pom.xml","build.gradle","Makefile","CMakeLists.txt","composer.json","bun.lock","pnpm-lock.yaml","requirements.txt"].filter(m=>existsSync(path.join(root,m)))
      const git = existsSync(path.join(root, ".git")) ? sh("git", ["-C", root, "status", "--short"], root, 10000).stdout.split("\n").filter(Boolean).slice(0,40) : null
      const mcps = existsSync(path.join(root, "packages/cli/assets/mcps")) ? readdirSync(path.join(root, "packages/cli/assets/mcps")) : []
      const agentsDir = path.join(root, "packages/cli/assets/opencode-defaults/agents")
      const agents = existsSync(agentsDir) ? readdirSync(agentsDir) : []
      const todos = rg(root, "TODO|FIXME", undefined, 40).lines
      return text({ root, file_count: files.length, manifests, by_ext_top: Object.entries(byExt).sort((a,b)=>b[1]-a[1]).slice(0,20), git_dirty_sample: git, mcps, agents, todos_sample: todos })
    }
    case "dev_repo_map": {
      const root = safeRoot(String(args.root))
      const maxFiles = Math.min(Number(args.max_files)||2000, 8000)
      const files = walkFiles(root, maxFiles)
      const sample = files.slice(0, 200).map(f=>path.relative(root,f))
      const sym = rg(root, "(function\\s+\\w+|class\\s+\\w+|type\\s+\\w+\\s*=|interface\\s+\\w+|def\\s+\\w+\\(|export\\s+(const|function|class|type)\\s+\\w+)", "*.{ts,tsx,js,py,go,rs,java}", 120)
      const imports = rg(root, "^(import\\s|from\\s+\\S+\\s+import|require\\()","*.{ts,tsx,js,py}", 80)
      return text({ root, total_files: files.length, sample_files: sample, symbols_sample: sym.lines, imports_sample: imports.lines })
    }
    case "dev_search_code": {
      const root = safeRoot(String(args.root))
      const pattern = String(args.pattern||"")
      if (!pattern) return fail("pattern vazio")
      const max = Math.min(Number(args.max)||100, 400)
      const r = rg(root, pattern, args.glob ? String(args.glob) : undefined, max)
      return text({ root, pattern, tool: r.tool, code: r.code, lines: r.lines, stdout: cap(r.stdout, 12000), stderr: cap(r.stderr,2000) })
    }
    case "dev_search_symbols": {
      const root = safeRoot(String(args.root))
      const nameS = String(args.name||"").replace(/[^\w$-]/g, "")
      if (!nameS) return fail("name invalido")
      const pat = "(function\\s+"+nameS+"\\b|class\\s+"+nameS+"\\b|type\\s+"+nameS+"\\b|interface\\s+"+nameS+"\\b|def\\s+"+nameS+"\\b|const\\s+"+nameS+"\\b|let\\s+"+nameS+"\\b|"+nameS+"\\s*=)"
      const r = rg(root, pat, undefined, Math.min(Number(args.max)||80, 200))
      return text({ root, name: nameS, tool: r.tool, code: r.code, lines: r.lines, stdout: cap(r.stdout, 12000) })
    }
    case "dev_diagnostics": {
      const root = safeRoot(String(args.root))
      const timeout = Math.min(Number(args.timeout_ms)||60000, 180000)
      const files = Array.isArray(args.files) ? (args.files as string[]).slice(0, 200) : []
      const checks: any[] = []
      const run = (id: string, cmd: string, a: string[], when=true) => {
        if (!when) { checks.push({id, status:"skipped"}); return }
        if (!has(cmd)) { checks.push({id, status:"missing", tool:cmd}); return }
        const r = sh(cmd, a, root, timeout)
        checks.push({id, status: r.code === 0 ? "ok" : "issues", code: r.code, signal: r.signal, cmd: r.cmd, stdout: cap(r.stdout, 8000), stderr: cap(r.stderr, 4000), error: r.error})
      }
      const hasPy = existsSync(path.join(root, "pyproject.toml")) || files.some((f:string)=>f.endsWith('.py'))
      run("ruff", "ruff", ["check", "."], hasPy)
      run("pyright", "pyright", [], hasPy && existsSync(path.join(root, "pyproject.toml")))
      const hasPkg = existsSync(path.join(root, "package.json"))
      const hasBiome = existsSync(path.join(root, "biome.json")) || existsSync(path.join(root, "biome.jsonc"))
      run("biome", "bunx", ["biome", "check", "."], hasBiome)
      run("eslint", "bunx", ["eslint", ".", "--ext", ".js,.ts,.tsx"], hasPkg && !hasBiome && (existsSync(path.join(root, ".eslintrc")) || existsSync(path.join(root, ".eslintrc.js")) || existsSync(path.join(root, ".eslintrc.json")) || existsSync(path.join(root, "eslint.config.js")) || existsSync(path.join(root, "eslint.config.mjs"))))
      run("tsc", "bunx", ["tsc", "--noEmit"], hasPkg && existsSync(path.join(root, "tsconfig.json")))
      run("semgrep", "semgrep", ["--config", "auto", "--quiet", "--error", "."], has("semgrep"))
      run("git-status", "git", ["-C", root, "status", "--short"], existsSync(path.join(root, ".git")))
      const summary = { ok: checks.filter((c:any)=>c.status==='ok').length, issues: checks.filter((c:any)=>c.status==='issues').length, missing: checks.filter((c:any)=>c.status==='missing').length, skipped: checks.filter((c:any)=>c.status==='skipped').length }
      return text({ root, summary, note: "diagnosticos sao evidencia de execucao; correcao so pode ser afirmada apos reexecucao com sucesso.", checks })
    }
    case "dev_fix_preview": {
      const file = path.resolve(String(args.file))
      if (!existsSync(file)) return fail("arquivo nao existe: " + file)
      const before = readFileSync(file, "utf8")
      const oldS = String(args.old ?? "")
      const newS = String(args.new ?? "")
      if (!oldS) return fail("old vazio")
      if (!before.includes(oldS)) return fail("old nao encontrado no arquivo (sem match exato)")
      const after = before.replace(oldS, newS)
      const diff = unifiedDiff(path.basename(file), before, after)
      return text({ file, applied: false, diff, note: "preview only - nenhuma alteracao aplicada. Use edit/patch apos revisar." })
    }
    case "dev_memory_put": {
      const project = String(args.project); const category = String(args.category)
      const key = String(args.key); const value = String(args.value)
      const rec = { ts: new Date().toISOString(), project, category, key, value, source: args.source ? String(args.source) : "agent", id: createHash("sha1").update(project+"|"+category+"|"+key+"|"+value+"|"+Date.now()).digest("hex").slice(0,12) }
      const f = memFile(project, category)
      appendFileSync(f, JSON.stringify(rec) + "\n")
      return text({ ok: true, stored: rec, file: f })
    }
    case "dev_memory_get": {
      const recs = readJsonl(memFile(String(args.project), String(args.category)), 5000).filter((r:any)=>r.key===String(args.key))
      return text({ ok: true, count: recs.length, latest: recs[recs.length-1] ?? null, records: recs.slice(-20) })
    }
    case "dev_memory_list": {
      const recs = readJsonl(memFile(String(args.project), String(args.category)), Math.min(Number(args.limit)||100, 1000))
      return text({ ok: true, count: recs.length, records: recs })
    }
    case "dev_memory_search": {
      const project = String(args.project); const q = String(args.query).toLowerCase()
      const cats = ["project","knowledge","session","learning","preference"]
      const hits: any[] = []
      for (const c of cats) for (const r of readJsonl(memFile(project,c), 2000)) {
        const hay = (String(r.key)+"\n"+String(r.value)).toLowerCase()
        if (hay.includes(q)) hits.push(r)
      }
      const limit = Math.min(Number(args.limit)||50, 200)
      return text({ ok: true, count: hits.length, records: hits.slice(-limit) })
    }
    case "dev_learning_record": {
      const project = String(args.project)
      const result = String(args.result)
      const evidence = args.evidence ? String(args.evidence) : ""
      const confirmed = result === "confirmed" && evidence.trim().length > 0
      const rec = { ts: new Date().toISOString(), project, problem: String(args.problem), attempt: String(args.attempt), result: confirmed ? "confirmed" : (result === "confirmed" ? "proposed" : result), evidence: evidence || null, validated: confirmed, note: confirmed ? "confirmado com evidencia" : (result==="confirmed" ? "rebaixado para proposed: sem evidencia" : "registrado sem validacao automatica") }
      appendFileSync(learnFile(project), JSON.stringify(rec)+"\n")
      return text({ ok: true, stored: rec })
    }
    case "dev_learning_list": {
      const recs = readJsonl(learnFile(String(args.project)), Math.min(Number(args.limit)||100, 1000))
      return text({ ok: true, count: recs.length, records: recs })
    }
    case "dev_tool_registry": {
      const root = args.root ? safeRoot(String(args.root)) : undefined
      const base = root ?? process.cwd()
      const catalog = readJsonSafe(path.join(base, "packages/cli/assets/mcp/catalog.json")) ?? readJsonSafe(path.join(DATA, "mcp", "managed.json"))
      const idx = readJsonSafe(path.join(base, "packages/cli/assets/opencode-defaults/mcp-index.json"))
      const mcpsDir = path.join(base, "packages/cli/assets/mcps")
      const installed = existsSync(mcpsDir) ? readdirSync(mcpsDir) : []
      const managed = readJsonSafe(path.join(DATA, "mcp", "managed.json"))
      return text({ base, installed_mcps: installed, catalog_count: catalog?.mcps?.length ?? null, index_servers: idx?.servers ? Object.keys(idx.servers) : null, managed_servers: managed?.servers ? Object.keys(managed.servers) : null, managed_path: path.join(DATA, "mcp", "managed.json") })
    }
    case "dev_tool_status": {
      const names = ["rg","git","bun","node","python3","ruff","pyright","eslint","biome","semgrep","ast-grep","sg","tree-sitter","difft","ctags"]
      const status: Record<string, any> = {}
      for (const n of names) {
        const p = sh(process.platform === "win32" ? "where" : "which", [n])
        status[n] = { present: p.code === 0, path: (p.stdout.split("\n")[0] || null) }
      }
      return text({ os: process.platform, arch: process.arch, tools: status })
    }
    default:
      return fail("tool desconhecida: " + name)
  }
}

const server = { name: "dev-intel", version: "1.0.0", protocolVersion: "2024-11-05", capabilities: { tools: {} } }
function send(msg: unknown) { process.stdout.write(JSON.stringify(msg) + "\n") }
async function onMessage(msg: any) {
  const { id, method, params } = msg || {}
  if (method === "initialize") return send({ jsonrpc: "2.0", id, result: { protocolVersion: server.protocolVersion, capabilities: server.capabilities, serverInfo: { name: server.name, version: server.version } } })
  if (method === "notifications/initialized" || method === "ping") { if (id !== undefined) send({ jsonrpc: "2.0", id, result: {} }); return }
  if (method === "tools/list") return send({ jsonrpc: "2.0", id, result: { tools } })
  if (method === "tools/call") {
    const name = params?.name
    const args = isObj(params?.arguments) ? params.arguments : {}
    try { return send({ jsonrpc: "2.0", id, result: await handle(String(name), args) }) }
    catch (e: any) { return send({ jsonrpc: "2.0", id, result: fail(String(e?.message || e)) }) }
  }
  if (id !== undefined) send({ jsonrpc: "2.0", id, error: { code: -32601, message: "method not found: " + method } })
}
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
rl.on("line", (line) => { if (!line.trim()) return; try { onMessage(JSON.parse(line)) } catch {} })
