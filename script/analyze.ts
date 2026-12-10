#!/usr/bin/env bun
// Bateria unica de analise do Makai: roda TODOS os analisadores, normaliza os achados,
// deduplica, ordena por severidade, SUGERE correcao e grava relatorio. Nao faz build.
//
// Uso:
//   bun script/analyze.ts                     -> repo inteiro: oxlint + ast-grep + semgrep + bugs
//   bun script/analyze.ts --changed [base]    -> so arquivos alterados desde <base> (padrao HEAD)
//   bun script/analyze.ts --paths a.ts b.tsx  -> escopo explicito
//   bun script/analyze.ts --full              -> inclui typecheck (bun check por pacote) + property tests, mais lento
//   bun script/analyze.ts --fix               -> aplica autofix seguro (exige --changed ou --paths)
//   bun script/analyze.ts --strict            -> warnings tambem reprovam
//   bun script/analyze.ts --advisory          -> nunca reprova (so relata)
//   bun script/analyze.ts --top 40            -> quantos achados mostram no console
//   bun script/analyze.ts --json              -> imprime o JSON no stdout
//
// Saida: docs/agents/ANALYSIS.md (legivel) + docs/agents/analysis.json (maquina).
// Exit: 1 se houver achado de severidade "error" (ou warning com --strict), salvo --advisory.
// Os avisos anti-slop pre-existentes do fork NAO reprovam por padrao: sao advisory.

import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const tool = (n: string) => path.join(root, "node_modules", ".bin", n)
const mdFile = path.join(root, "docs", "agents", "ANALYSIS.md")
const jsonFile = path.join(root, "docs", "agents", "analysis.json")
const baselineFile = path.join(root, "docs", "agents", "analysis-baseline.json")

type Sev = "error" | "warning" | "info"
type Finding = {
  tool: string
  file: string
  line: number
  col: number
  severity: Sev
  rule: string
  message: string
  fixable: boolean
  suggestion: string
  tools?: string[]
}
type Skipped = { tool: string; reason: string }

// ---------- argumentos ----------
const argv = process.argv.slice(2)
const has = (f: string) => argv.includes(f)
const flagValue = (f: string): string | undefined => {
  const eq = argv.find((a) => a.startsWith(f + "="))
  if (eq) return eq.slice(f.length + 1)
  const i = argv.indexOf(f)
  return i >= 0 ? argv[i + 1] : undefined
}
if (has("--help") || has("-h")) {
  console.log([
    "Bateria unica de analise (oxlint + ast-grep + semgrep + bugs [+ tsc]).",
    "",
    "  bun script/analyze.ts                    repo inteiro (advisory)",
    "  bun script/analyze.ts --changed [base]   so arquivos alterados desde base (padrao HEAD)",
    "  bun script/analyze.ts --paths a.ts b.tsx escopo explicito",
    "  ... --baseline                          so falha em achado NOVO vs analysis-baseline.json",
    "  ... --update-baseline                    grava o estado atual como baseline",
    "  ... --full                              inclui typecheck (bun check por pacote) + property tests, mais lento",
    "  ... --fix                               autofix seguro (exige --changed ou --paths)",
    "  ... --strict | --advisory               warnings reprovam | nunca reprova",
    "  ... --top N | --json                    quantos no console | JSON no stdout",
    "",
    "Saida: docs/agents/ANALYSIS.md + analysis.json + analysis-baseline.json",
  ].join("\n"))
  process.exit(0)
}
const strict = has("--strict")
const advisory = has("--advisory")
const full = has("--full")
const wantJson = has("--json")
const fixMode = has("--fix")
const topN = Number(flagValue("--top") ?? 25)

// ---------- escopo ----------
type Scope = { kind: "all" } | { kind: "files"; files: string[] }
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/

function git(args: string[]): string[] {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8" })
  if (r.status !== 0) return []
  return (r.stdout ?? "").split("\n").map((s) => s.trim()).filter(Boolean)
}

function pathsArgs(): string[] {
  const eq = argv.find((a) => a.startsWith("--paths="))
  if (eq) return eq.slice("--paths=".length).split(/[,\s]+/).filter(Boolean)
  const i = argv.indexOf("--paths")
  if (i < 0) return []
  const out: string[] = []
  for (let j = i + 1; j < argv.length; j++) {
    if (argv[j].startsWith("--")) break
    out.push(argv[j])
  }
  return out.flatMap((p) => p.split(/[,\s]+/)).filter(Boolean)
}

function resolveScope(): { scope: Scope; label: string } {
  const rawPaths = pathsArgs()
  if (rawPaths.length) {
    const files = rawPaths
      .map((p) => path.resolve(root, p))
      .filter((p) => fs.existsSync(p) && CODE.test(p))
    return { scope: { kind: "files", files }, label: "--paths (" + files.length + ")" }
  }
  if (has("--changed")) {
    const eqBase = argv.find((a) => a.startsWith("--changed="))
    const i = argv.indexOf("--changed")
    const nxt = i >= 0 ? argv[i + 1] : undefined
    const base = eqBase ? eqBase.slice("--changed=".length) : nxt && !nxt.startsWith("-") ? nxt : process.env.GATE_BASE ?? "HEAD"
    const tracked = git(["diff", "--name-only", "--diff-filter=ACMR", base])
    const untracked = git(["ls-files", "--others", "--exclude-standard"])
    const files = [...new Set([...tracked, ...untracked])]
      .map((p) => path.resolve(root, p))
      .filter((p) => fs.existsSync(p) && CODE.test(p))
    return { scope: { kind: "files", files }, label: "--changed " + base + " (" + files.length + ")" }
  }
  return { scope: { kind: "all" }, label: "repo inteiro" }
}

// ---------- execucao ----------
function run(argv: string[], cwd: string, timeoutMs = 600_000): { code: number | null; stdout: string; stderr: string; timedOut: boolean } {
  const r = spawnSync(argv[0], argv.slice(1), { cwd, encoding: "utf8", maxBuffer: 512 * 1024 * 1024, timeout: timeoutMs })
  return {
    code: r.status,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
    timedOut: (r.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT",
  }
}
const rel = (p: string) => {
  const r = path.isAbsolute(p) ? path.relative(root, p) : p
  return r.replace(/^\.\//, "")
}
const sevOf = (s: string): Sev => (s === "error" || s === "ERROR" ? "error" : s === "info" || s === "INFO" || s === "note" ? "info" : "warning")

// ---------- normalizacao de sugestoes ----------
const OXLINT_SUGGEST: Record<string, string> = {
  "anti-slop(require-readable-spacing)": "Insira uma linha em branco antes da instrucao (oxlint --fix corrige).",
  "anti-slop(no-else-return)": "Retorne cedo em vez de usar bloco else.",
  "anti-slop(no-nested-ternary)": "Troque o ternario aninhado por if/else ou funcao nomeada.",
  "no-unused-vars": "Remova a variavel/import nao usado.",
  "no-console": "Troque console.* pelo logger do projeto.",
  "no-explicit-any": "Substitua any por um tipo concreto ou unknown.",
  "no-non-null-assertion": "Evite o ! nao nulo; trate o caso ausente.",
}
function suggestionFor(f: Omit<Finding, "suggestion">): string {
  if (f.tool === "oxlint") return OXLINT_SUGGEST[f.rule] ?? "Ajuste conforme a regra " + f.rule + " (rode oxlint --fix neste arquivo para o que for automatico)."
  if (f.tool === "ast-grep") {
    return f.fixable
      ? "Correcao automatica disponivel: ast-grep scan --update-all (ou aplique o fix da regra " + f.rule + ")."
      : "Ajuste o padrao da regra " + f.rule + " no ponto indicado."
  }
  if (f.tool === "semgrep") return f.message + " Revise o fluxo e remova/sanitize a entrada."
  if (f.tool === "tsc") return "Corrija o tipo/import apontado pelo compilador (a mensagem acima indica o alvo)."
  if (f.tool === "property") return "Invariante quebrado: o fast-check achou uma entrada valida que viola a propriedade. Corrija o codigo (ou o contrato) e adicione o contraexemplo como teste fixo."
  if (f.tool === "bugs") return "Corrija a causa e registre um teste de regressao em docs/agents/bugs/."
  if (f.tool === "todo") return "Resolva o TODO ou converta em issue rastreavel antes do build."
  return "Revisar manualmente."
}

// ---------- analisadores ----------
function analyzeOxlint(scope: Scope): { findings: Finding[]; skipped?: Skipped } {
  if (!fs.existsSync(tool("oxlint"))) return { findings: [], skipped: { tool: "oxlint", reason: "binario ausente" } }
  const args = ["--format", "json"]
  if (scope.kind === "files") {
    if (!scope.files.length) return { findings: [] }
    args.push(...scope.files)
  } else args.push(".")
  const r = run([tool("oxlint"), ...args], root)
  let data: { diagnostics?: Array<Record<string, unknown>> }
  try { data = JSON.parse(r.stdout) } catch { return { findings: [], skipped: { tool: "oxlint", reason: "json invalido: " + r.stderr.slice(0, 120) } } }
  const findings: Finding[] = []
  for (const d of data.diagnostics ?? []) {
    const labels = d.labels as Array<{ span?: { line?: number; column?: number } }> | undefined
    const span = labels?.[0]?.span
    const rule = String(d.code ?? "oxlint")
    const base = {
      tool: "oxlint",
      file: rel(String(d.filename ?? "")),
      line: Number(span?.line ?? 0),
      col: Number(span?.column ?? 0),
      severity: sevOf(String(d.severity ?? "warning")),
      rule,
      message: String(d.message ?? "").trim(),
      fixable: rule in OXLINT_SUGGEST || /spacing|unused|no-else-return/.test(rule),
    }
    findings.push({ ...base, suggestion: suggestionFor(base) })
  }
  return { findings }
}

const AST_CONFIGS: Array<{ name: string; config?: string; rule?: string; paths: string[]; args?: string[] }> = [
  { name: "rules", config: "script/ast-grep/sgconfig.yml", paths: ["packages/util/src", "packages/core/src", "packages/server/src", "packages/protocol/src", "packages/cli/src"] },
  { name: "gui-plugins", config: "script/ast-grep/gui-plugins/sgconfig.yml", paths: ["packages/gui-plugins"] },
  { name: "effect-simplifications", config: "script/ast-grep/effect-simplifications/sgconfig.yml", args: ["--off=unused-suppression"], paths: ["packages"] },
  { name: "dialog-size", rule: "script/ast-grep/dialog-size.yml", paths: ["packages"] },
]

function analyzeAstGrep(scope: Scope): { findings: Finding[]; skipped?: Skipped } {
  if (!fs.existsSync(tool("ast-grep"))) return { findings: [], skipped: { tool: "ast-grep", reason: "binario ausente" } }
  const findings: Finding[] = []
  for (const cfg of AST_CONFIGS) {
    const args = ["scan"]
    if (cfg.rule) args.push("--rule", path.join(root, cfg.rule))
    else args.push("-c", path.join(root, cfg.config!))
    if (cfg.args) args.push(...cfg.args)
    args.push("--json")
    if (scope.kind === "files") {
      const roots = cfg.paths.map((p) => path.join(root, p))
      const files = scope.files.filter((f) => roots.some((rp) => f === rp || f.startsWith(rp + path.sep)))
      if (!files.length) continue
      args.push(...files)
    } else args.push(...cfg.paths.map((p) => path.join(root, p)))
    const r = run([tool("ast-grep"), ...args], root)
    let data: Array<Record<string, unknown>>
    try { data = JSON.parse(r.stdout) } catch { continue }
    for (const m of Array.isArray(data) ? data : []) {
      const range = m.range as { start?: { line?: number; column?: number } } | undefined
      const rule = String(m.ruleId ?? cfg.name)
      const fixable = Boolean(m.replacement) || Array.isArray(m.fixes)
      const base = {
        tool: "ast-grep",
        file: rel(String(m.file ?? "")),
        line: Number(range?.start?.line ?? 0) + 1,
        col: Number(range?.start?.column ?? 0) + 1,
        severity: sevOf(String((m.severity as string) ?? "warning")),
        rule: cfg.name + "/" + rule,
        message: String((m.message as string) ?? rule).trim(),
        fixable,
      }
      findings.push({ ...base, suggestion: suggestionFor(base) })
    }
  }
  return { findings }
}

function analyzeSemgrep(scope: Scope): { findings: Finding[]; skipped?: Skipped } {
  const cfgDir = path.join(root, "script", "semgrep")
  if (!fs.existsSync(cfgDir)) return { findings: [], skipped: { tool: "semgrep", reason: "script/semgrep ausente" } }
  const args = ["--json", "--metrics=off", "--quiet", "--config", cfgDir]
  if (scope.kind === "files") {
    if (!scope.files.length) return { findings: [] }
    args.push(...scope.files)
  } else args.push(path.join(root, "packages"))
  const r = run(["uvx", "semgrep", ...args], root, 900_000)
  let data: { results?: Array<Record<string, unknown>>; errors?: unknown[] }
  try { data = JSON.parse(r.stdout) } catch {
    return { findings: [], skipped: { tool: "semgrep", reason: (r.stderr || "semgrep falhou").slice(0, 160) } }
  }
  const findings: Finding[] = []
  for (const m of data.results ?? []) {
    const start = m.start as { line?: number; col?: number } | undefined
    const extra = m.extra as { message?: string; severity?: string; fix?: string } | undefined
    const check = String(m.check_id ?? "semgrep")
    const base = {
      tool: "semgrep",
      file: rel(String(m.path ?? "")),
      line: Number(start?.line ?? 0),
      col: Number(start?.col ?? 0),
      severity: sevOf(String(extra?.severity ?? "warning")),
      rule: check.split(".").pop() ?? check,
      message: String(extra?.message ?? check).trim(),
      fixable: Boolean(extra?.fix),
    }
    findings.push({ ...base, suggestion: suggestionFor(base) })
  }
  return { findings }
}

// Pacotes a typecheckar: no modo --all, todo packages/* com script "typecheck"; no modo arquivos, o pacote
// dono de cada arquivo (subindo ate achar package.json, sem nunca cair no tsconfig da raiz que puxa docs/).
function typecheckPackages(scope: Scope): string[] {
  const dirs = new Set<string>()
  if (scope.kind === "all") {
    const pk = path.join(root, "packages")
    if (fs.existsSync(pk)) {
      for (const name of fs.readdirSync(pk)) {
        const d = path.join(pk, name)
        if (hasTypecheckScript(d)) dirs.add(d)
      }
    }
    return [...dirs]
  }
  for (const f of scope.files) {
    let dir = path.dirname(f)
    while (dir !== root && dir.startsWith(root)) {
      if (fs.existsSync(path.join(dir, "package.json"))) { if (hasTypecheckScript(dir)) dirs.add(dir); break }
      dir = path.dirname(dir)
    }
  }
  return [...dirs]
}

function hasTypecheckScript(dir: string): boolean {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) as { scripts?: Record<string, string> }
    return Boolean(pkg.scripts?.typecheck)
  } catch { return false }
}

function analyzeTypecheck(scope: Scope): { findings: Finding[]; skipped?: Skipped } {
  const dirs = typecheckPackages(scope)
  if (!dirs.length) return { findings: [], skipped: { tool: "tsc", reason: "nenhum pacote afetado com script typecheck" } }
  const findings: Finding[] = []
  const seen = new Set<string>()
  const skips: string[] = []
  // Cada pacote roda o proprio "typecheck" (bun check --no-script -b), que usa o tsconfig certo e nao puxa docs/.
  // A saida vem em blocos <error file=".." line=".." column=".." code="TSxxxx">mensagem<source>..
  const re = /<error file="([^"]+)" line="(\d+)" column="(\d+)" code="(TS\d+)">\s*([\s\S]*?)\s*(?:<source>|<\/error>)/g
  for (const dir of dirs) {
    const r = run(["bun", "run", "typecheck"], dir, 600_000)
    const out = r.stdout + "\n" + r.stderr
    if (r.timedOut) { skips.push(path.basename(dir) + ": timeout"); continue }
    let m: RegExpExecArray | null
    while ((m = re.exec(out))) {
      const file = rel(path.resolve(dir, m[1]))
      const line = Number(m[2])
      const col = Number(m[3])
      const code = m[4]
      const key = file + "|" + line + "|" + col + "|" + code
      if (seen.has(key)) continue
      seen.add(key)
      const base = {
        tool: "tsc",
        file,
        line,
        col,
        severity: "error" as Sev,
        rule: code,
        message: m[5].replace(/\s+/g, " ").trim(),
        fixable: false,
      }
      findings.push({ ...base, suggestion: suggestionFor(base) })
    }
  }
  return { findings, skipped: skips.length ? { tool: "tsc", reason: skips.join("; ") } : undefined }
}

// Roda os property tests (*.property.test.ts) do fast-check. No --full pega todos; no escopo de arquivos, so os
// alterados. bun test nao pode rodar da raiz (bunfig bloqueia), entao roda por pacote dono do arquivo.
function analyzeProperty(scope: Scope): { findings: Finding[]; skipped?: Skipped } {
  const all = git(["ls-files", "*.property.test.ts"])
  const files = scope.kind === "all" ? all : all.filter((f) => scope.files.some((abs) => rel(abs) === f))
  if (!files.length) return { findings: [] }
  const byPkg = new Map<string, string[]>()
  for (const f of files) {
    const abs = path.resolve(root, f)
    let dir = path.dirname(abs)
    while (dir !== root && dir.startsWith(root) && !fs.existsSync(path.join(dir, "package.json"))) dir = path.dirname(dir)
    if (dir === root) continue
    const list = byPkg.get(dir) ?? []
    list.push(path.relative(dir, abs))
    byPkg.set(dir, list)
  }
  const findings: Finding[] = []
  const mk = (file: string, rule: string, message: string) => {
    const base = { tool: "property", file, line: 0, col: 0, severity: "error" as Sev, rule, message, fixable: false }
    findings.push({ ...base, suggestion: suggestionFor(base) })
  }
  for (const [dir, rels] of byPkg) {
    const r = run(["bun", "test", ...rels], dir, 300_000)
    const out = r.stdout + "\n" + r.stderr
    if (r.timedOut) { mk(path.relative(root, dir), "property-timeout", "property tests excederam o tempo"); continue }
    if (r.code === 0) continue
    const fails = [...out.matchAll(/^\(fail\)\s+(.+?)(?:\s+\[[\d.]+ms\])?$/gm)].map((m) => m[1].trim())
    if (!fails.length) mk(path.relative(root, dir), "property-suite", "suite de property tests falhou (exit " + (r.code ?? "?") + ")")
    else for (const f of fails) mk(path.relative(root, dir), "property", f)
  }
  return { findings }
}

function analyzeBugs(): { findings: Finding[] } {
  const dir = path.join(root, "docs", "agents", "bugs")
  const findings: Finding[] = []
  if (!fs.existsSync(dir)) return { findings }
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".md") || f.toLowerCase() === "readme.md") continue
    const text = fs.readFileSync(path.join(dir, f), "utf8")
    const fields: Record<string, string> = {}
    for (const line of text.split(/\r?\n/)) {
      const mm = line.match(/^\s*[-*]\s*\**([^*:]+?)\**\s*:\s*(.*)$/)
      if (mm) fields[mm[1].trim().toLowerCase()] = mm[2].trim()
    }
    const st = (fields["status"] ?? "").toLowerCase()
    if (st === "aberto" || st === "upstream") {
      const base = {
        tool: "bugs",
        file: rel(path.join(dir, f)),
        line: 0,
        col: 0,
        severity: (st === "upstream" ? "info" : "warning") as Sev,
        rule: f.replace(/\.md$/, ""),
        message: (fields["sintoma"] ?? f).trim(),
        fixable: false,
      }
      findings.push({ ...base, suggestion: suggestionFor(base) })
    }
    for (const k of ["sintoma", "causa", "status"]) {
      if (!fields[k]) {
        const base = { tool: "bugs", file: rel(path.join(dir, f)), line: 0, col: 0, severity: "error" as Sev, rule: "registry", message: "falta campo " + k, fixable: false }
        findings.push({ ...base, suggestion: "Preencha o campo no registro do bug." })
      }
    }
  }
  return { findings }
}

function analyzeTodos(scope: Scope): { findings: Finding[] } {
  if (scope.kind !== "files") return { findings: [] }
  const findings: Finding[] = []
  const re = /\b(TODO|FIXME|HACK|XXX|BUG)\b[: ]?(.*)$/
  for (const file of scope.files) {
    let text: string
    try { text = fs.readFileSync(file, "utf8") } catch { continue }
    text.split(/\r?\n/).forEach((line, i) => {
      if (!/\/\/|\/\*|\*/.test(line)) return
      const m = line.match(re)
      if (!m) return
      const base = { tool: "todo", file: rel(file), line: i + 1, col: 0, severity: "info" as Sev, rule: m[1], message: (m[2] ?? "").trim() || m[1], fixable: false }
      findings.push({ ...base, suggestion: suggestionFor(base) })
    })
  }
  return { findings }
}

// ---------- dedup ----------
function dedup(findings: Finding[]): Finding[] {
  const order: Record<Sev, number> = { error: 0, warning: 1, info: 2 }
  const map = new Map<string, Finding>()
  for (const f of findings) {
    const key = f.file + ":" + f.line + ":" + f.col + ":" + f.message
    const prev = map.get(key)
    if (!prev) { map.set(key, { ...f, tools: [f.tool] }); continue }
    prev.tools = [...new Set([...(prev.tools ?? []), f.tool])]
    if (order[f.severity] < order[prev.severity]) prev.severity = f.severity
    prev.fixable = prev.fixable || f.fixable
  }
  return [...map.values()].sort((a, b) => order[a.severity] - order[b.severity] || a.file.localeCompare(b.file) || a.line - b.line)
}

// ---------- autofix ----------
function autofix(scope: Scope): void {
  if (scope.kind === "all") {
    console.log("--fix exige --changed ou --paths (nao aplico autofix no repo inteiro).")
    return
  }
  if (!scope.files.length) return
  console.log("> autofix: oxlint --fix em " + scope.files.length + " arquivo(s)")
  run([tool("oxlint"), "--fix", ...scope.files], root)
  for (const cfg of AST_CONFIGS) {
    const args = ["scan", cfg.rule ? "--rule" : "-c", path.join(root, cfg.rule ?? cfg.config!), ...(cfg.args ?? []), "--update-all"]
    args.push(...scope.files)
    console.log("> autofix ast-grep: " + cfg.name)
    run([tool("ast-grep"), ...args], root)
  }
}

// ---------- relatorio ----------
function writeReport(meta: { label: string; findings: Finding[]; skipped: Skipped[]; seconds: number; baselineNote?: string }): { error: number; warning: number; info: number } {
  const counts = { error: 0, warning: 0, info: 0 }
  for (const f of meta.findings) counts[f.severity]++
  const byTool = new Map<string, number>()
  for (const f of meta.findings) byTool.set(f.tool, (byTool.get(f.tool) ?? 0) + 1)
  const commit = git(["rev-parse", "--short", "HEAD"])[0] ?? "desconhecido"
  const at = new Date().toISOString()

  const json = { at, commit, scope: meta.label, seconds: +meta.seconds.toFixed(1), counts, byTool: Object.fromEntries(byTool), skipped: meta.skipped, findings: meta.findings }
  fs.mkdirSync(path.dirname(jsonFile), { recursive: true })
  fs.writeFileSync(jsonFile, JSON.stringify(json, null, 2) + "\n")

  const sevTitle: Record<Sev, string> = { error: "Erros (bloqueiam por padrao)", warning: "Avisos (advisory salvo --strict)", info: "Info" }
  const lines: string[] = []
  lines.push("# Analise automatica (bateria unica)")
  lines.push("")
  lines.push("Gerado: " + at + "  |  commit: " + commit + "  |  escopo: " + meta.label + "  |  " + meta.seconds.toFixed(1) + "s")
  lines.push("")
  lines.push("Totais: **" + counts.error + " erro(s)**, " + counts.warning + " aviso(s), " + counts.info + " info - " + meta.findings.length + " achado(s) unicos.")
  lines.push("")
  lines.push("Ferramentas: " + [...byTool.entries()].map(([k, v]) => k + "=" + v).join(", ") + (meta.skipped.length ? " | puladas: " + meta.skipped.map((s) => s.tool).join(", ") : ""))
  if (meta.baselineNote) lines.push("")
  if (meta.baselineNote) lines.push("_Baseline_: " + meta.baselineNote)
  lines.push("")
  for (const sev of ["error", "warning", "info"] as Sev[]) {
    const list = meta.findings.filter((f) => f.severity === sev)
    if (!list.length) continue
    lines.push("## " + sevTitle[sev] + " (" + list.length + ")")
    lines.push("")
    const shown = sev === "error" ? list.length : Math.min(list.length, 400)
    for (const f of list.slice(0, shown)) {
      lines.push("- **" + f.rule + "** '" + f.file + (f.line ? ":" + f.line : "") + "' [" + (f.tools ?? [f.tool]).join("+") + "] - " + f.message)
      lines.push("  - _Correcao sugerida:_ " + f.suggestion)
    }
    if (shown < list.length) lines.push("- ... mais " + (list.length - shown) + " em analysis.json")
    lines.push("")
  }
  if (meta.skipped.length) {
    lines.push("## Ferramentas puladas")
    lines.push("")
    for (const s of meta.skipped) lines.push("- " + s.tool + ": " + s.reason)
    lines.push("")
  }
  fs.writeFileSync(mdFile, lines.join("\n"))
  return counts
}

// ---------- main ----------
const { scope, label } = resolveScope()
const t0 = performance.now()
const findings: Finding[] = []
const skipped: Skipped[] = []

const results = [
  analyzeOxlint(scope),
  analyzeAstGrep(scope),
  analyzeSemgrep(scope),
  analyzeBugs(),
  analyzeTodos(scope),
  ...(full ? [analyzeTypecheck(scope)] : []),
  ...(full ? [analyzeProperty(scope)] : []),
]
for (const r of results) {
  findings.push(...r.findings)
  if ("skipped" in r && r.skipped) skipped.push(r.skipped)
}

if (fixMode) {
  autofix(scope)
  findings.length = 0
  for (const r of [analyzeOxlint(scope), analyzeAstGrep(scope), analyzeSemgrep(scope), analyzeBugs()]) findings.push(...r.findings)
}

const all = dedup(findings)
const keyOf = (f: Finding) => f.file + "#" + f.rule + "#" + f.message
let unique = all
let baselineNote = ""
let baselineReset = false
const scopeKind: "all" | "files" = scope.kind
if (has("--update-baseline")) {
  baselineReset = true
  fs.mkdirSync(path.dirname(baselineFile), { recursive: true })
  fs.writeFileSync(baselineFile, JSON.stringify({ at: new Date().toISOString(), scope: scopeKind, keys: [...new Set(all.map(keyOf))] }, null, 2) + "\n")
  baselineNote = "baseline atualizado (" + all.length + " achados)"
  console.log(baselineNote)
} else if (has("--baseline")) {
  let base: { scope?: string; keys?: string[] } | undefined
  try { base = JSON.parse(fs.readFileSync(baselineFile, "utf8")) } catch {}
  if (!base) {
    baselineReset = true
    fs.mkdirSync(path.dirname(baselineFile), { recursive: true })
    fs.writeFileSync(baselineFile, JSON.stringify({ at: new Date().toISOString(), scope: scopeKind, keys: [...new Set(all.map(keyOf))] }, null, 2) + "\n")
    baselineNote = "baseline criado (" + all.length + " achados); ajuste so o que for novo daqui pra frente"
    console.log(baselineNote)
  } else if (base.scope && base.scope !== scopeKind) {
    baselineNote = "baseline ignorado: escopo do baseline=" + base.scope + " atual=" + scopeKind
    console.log(baselineNote)
  } else {
    const set = new Set(base.keys ?? [])
    unique = all.filter((f) => !set.has(keyOf(f)))
    baselineNote = "baseline: " + (all.length - unique.length) + " conhecido(s) ignorado(s), " + unique.length + " novo(s)"
    console.log(baselineNote)
  }
}
const seconds = (performance.now() - t0) / 1000
const allCounts = writeReport({ label, findings: all, skipped, seconds, baselineNote })
const newCounts = { error: 0, warning: 0, info: 0 }
for (const f of unique) newCounts[f.severity]++

if (wantJson) console.log(JSON.stringify({ counts: newCounts, findings: unique }, null, 2))

const pct = (n: number) => (unique.length ? Math.round((n / unique.length) * 100) : 0)
console.log("")
console.log("== Bateria: " + unique.length + " novo(s) / " + all.length + " total em " + seconds.toFixed(1) + "s (" + label + ") ==")
console.log("   erro=" + newCounts.error + "  aviso=" + newCounts.warning + "  info=" + newCounts.info)
const byToolConsole = new Map<string, number>()
for (const f of unique) byToolConsole.set(f.tool, (byToolConsole.get(f.tool) ?? 0) + 1)
console.log("   " + [...byToolConsole.entries()].map(([k, v]) => k + "=" + v + "(" + pct(v) + "%)").join("  "))
if (skipped.length) console.log("   puladas: " + skipped.map((s) => s.tool + " (" + s.reason + ")").join("; "))
const top = unique.filter((f) => f.severity === "error").slice(0, topN)
const show = top.length ? top : unique.slice(0, Math.min(topN, 10))
if (show.length) {
  console.log("")
  console.log("-- top " + show.length + " --")
  for (const f of show) {
    console.log("[" + f.severity + "] " + f.rule + " " + f.file + (f.line ? ":" + f.line : ""))
    console.log("   " + f.message)
    console.log("   -> " + f.suggestion)
  }
}
console.log("")
console.log("Relatorio: docs/agents/ANALYSIS.md + docs/agents/analysis.json")

const failed = advisory || baselineReset ? false : newCounts.error > 0 || (strict && newCounts.warning > 0)
process.exit(failed ? 1 : 0)
