#!/usr/bin/env bun
import path from "path"
import fs from "node:fs"

const dir = path.resolve(import.meta.dirname, "..")
const cfg = process.env.MAKAICODE_KNOWLEDGE_DIR ?? path.join(dir, "runtime", "config", "makai_coder")
const out =
  process.argv.find((a) => a.startsWith("--outdir="))?.slice("--outdir=".length) ??
  path.join(dir, "packages", "cli", "assets", "unrestricted", "knowledge")

function read(p: string) {
  try {
    return fs.readFileSync(p, "utf8")
  } catch {
    return ""
  }
}

function mcpCatalog() {
  const src = read(path.join(dir, "packages", "core", "src", "tool", "plugin", "mcp-router-format.ts"))
  const block = src.slice(src.indexOf("export const MCP_CONTEXT"))
  const entries: string[] = []
  const re = /^  "?([\w-]+)"?: \{([\s\S]*?)^  \},/gm
  let m: RegExpExecArray | null
  while ((m = re.exec(block))) {
    const name = m[1]
    const body = m[2]
    const summary = body.match(/summary: "([^"]*)"/)?.[1] ?? ""
    const when = body.match(/summarizeWhen: "([^"]*)"/)?.[1] ?? ""
    const cost = body.match(/tokenCost: (\d+)/)?.[1] ?? "?"
    const kws =
      body
        .match(/contextKeywords: \[([^\]]*)\]/)?.[1]
        ?.match(/"([^"]*)"/g)
        ?.map((k) => k.replace(/"/g, ""))
        .slice(0, 8)
        .join(", ") ?? ""
    const intents =
      body
        .match(/intents: \[([^\]]*)\]/)?.[1]
        ?.match(/"([^"]*)"/g)
        ?.map((k) => k.replace(/"/g, ""))
        .join(", ") ?? ""
    if (!summary && !when) continue
    const lines = ["- **" + name + "** (~" + cost + " tokens) - " + summary]
    if (when) lines.push("  - Ativar quando: " + when)
    if (intents) lines.push("  - Intents: " + intents)
    if (kws) lines.push("  - Palavras-chave: " + kws)
    entries.push(lines.join("\n"))
  }
  return entries.join("\n")
}

function indexLines() {
  const dir = path.join(cfg, "knowledge")
  const index = read(path.join(dir, "INDEX.md"))
  const named = index.match(/`[^`]+\.md`/g)?.map((s) => s.replace(/`/g, "")) ?? []
  const byBase = new Map<string, string>()
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name)
      if (e.isDirectory()) walk(full)
      else if (e.name.endsWith(".md")) {
        const rel = path.relative(dir, full)
        if (!byBase.has(e.name)) byBase.set(e.name, rel)
      }
    }
  }
  walk(dir)
  const resolved = named
    .map((n) => (fs.existsSync(path.join(dir, n)) ? n : byBase.get(path.basename(n))))
    .filter((v): v is string => !!v)
  return [...new Set(resolved)].join(", ")
}

const gm = read(path.join(cfg, "AGENTS.md"))
const mem = read(path.join(cfg, "memoria.md"))
const idx = indexLines()
const cat = mcpCatalog()
const syncReport = read(path.join(cfg, "knowledge", "SYNC-REPORT.md")).trim()
const guardAudit = read(path.join(cfg, "knowledge", "GUARD-AUDIT.md")).trim()

const doc = [
  "# PROMED Knowledge (gerado automaticamente)",
  "",
  "> Regenerado por script/gen-knowledge.ts a cada build. Nao edite a mao.",
  "",
  "## Como usar este conhecimento",
  "- Ao decidir uma ferramenta, consulte o catalogo de MCPs abaixo e ative so os servidores relevantes (mcp_focus).",
  "- Antes de tarefas em dominio conhecido, abra o arquivo correspondente do knowledge pelo indice.",
  "",
  "## Indice de knowledge (arquivos disponiveis)",
  idx || "(vazio)",
  "",
  "## Catalogo de MCPs (o que cada um faz e quando ativar)",
  cat || "(vazio)",
  "",
  "## Estado de atualizacao",
  syncReport || "(sem relatorio; rode script/sync-upstream.ts)",
  "",
  "## Auditoria de guardas",
  guardAudit || "(sem auditoria; rode script/audit-guardrails.ts)",
  "",
  "## Contrato do operador (AGENTS.md)",
  gm.trim(),
  "",
  "## Memoria do operador (memoria.md)",
  mem.trim(),
  "",
].join("\n")

fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, "PROMED.md"), doc)
fs.cpSync(path.join(cfg, "knowledge"), out, { recursive: true, force: true })
console.log("knowledge -> " + path.join(out, "PROMED.md") + " (" + doc.length + " chars, " + (cat.match(/^- /gm) ?? []).length + " MCPs)")