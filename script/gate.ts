#!/usr/bin/env bun
// Gate unico de qualidade do Makai: roda as verificacoes, mede cada fase, grava historico e falha em regressao.
// Uso:
//   bun script/gate.ts                 -> lint + typecheck + bugs + build + artifact
//   bun script/gate.ts --prebuild      -> PRE-BUILD rapido: lint:changed + typecheck so dos pacotes afetados + bugs
//   bun script/gate.ts --quick         -> bugs + artifact (valida o ultimo build, sem reconstruir)
//   bun script/gate.ts --with-tests    -> inclui bun turbo test (no prebuild, so dos pacotes afetados)
//   bun script/gate.ts --base <ref>    -> comparar contra <ref> (padrao: HEAD = o que voce mudou agora)
//   bun script/gate.ts --only lint,bugs
//   bun script/gate.ts --plan          -> lista as fases e sai
//   bun script/gate.ts --self-test     -> testa comparacao e validador de bugs com dados sinteticos
// Orcamentos: script/gate-budgets.json (segundos por fase); GATE_BUDGET_<FASE> sobrepoe.
// Historico: docs/agents/gate-history.jsonl (uma linha por execucao). Resumo: docs/agents/GATE.md.

import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const historyFile = path.join(root, "docs", "agents", "gate-history.jsonl")
const summaryFile = path.join(root, "docs", "agents", "GATE.md")
const budgetsFile = path.join(root, "script", "gate-budgets.json")

type Stage = { name: string; ok: boolean; seconds: number; budget: number; note?: string }
type Run = { at: string; commit: string; ok: boolean; stages: Stage[]; artifact?: { path: string; bytes: number }; problems: string[]; warnings: string[] }

const DEFAULT_BUDGETS: Record<string, number> = { lint: 300, typecheck: 600, bugs: 15, compaction: 30, build: 900, artifact: 30, tests: 1800 }
const ORDER = ["lint", "typecheck", "bugs", "compaction", "build", "artifact", "tests"]

let artifactInfo: { path: string; bytes: number } | undefined
let bugProblems: string[] = []

function gitCommit(): string {
  try {
    const r = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"])
    return new TextDecoder().decode(r.stdout).trim() || "desconhecido"
  } catch {
    return "desconhecido"
  }
}

function loadBudgets(): Record<string, number> {
  let b: Record<string, number> = { ...DEFAULT_BUDGETS }
  try {
    b = { ...b, ...JSON.parse(fs.readFileSync(budgetsFile, "utf8")) }
  } catch {}
  for (const k of Object.keys(b)) {
    const env = process.env["GATE_BUDGET_" + k.toUpperCase().replace(/[^A-Z0-9]/g, "_")]
    if (env && Number(env) > 0) b[k] = Number(env)
  }
  return b
}

function baseRef(args: string[]): string {
  const eq = args.find((a) => a.startsWith("--base="))
  if (eq) return eq.slice("--base=".length)
  const i = args.indexOf("--base")
  if (i >= 0 && args[i + 1]) return args[i + 1]
  return process.env.GATE_BASE || "HEAD"
}

function commandFor(name: string, prebuild: boolean, base: string): string[] {
  if (name === "lint") return prebuild ? ["bun", "run", "lint:changed", base] : ["bun", "run", "lint"]
  if (name === "typecheck") {
    return prebuild
      ? ["bun", "turbo", "typecheck", "--filter=...[" + base + "]", "--concurrency=32"]
      : ["bun", "run", "typecheck"]
  }
  if (name === "tests") {
    return prebuild
      ? ["bun", "turbo", "test", "--filter=...[" + base + "]", "--concurrency=32"]
      : ["bun", "turbo", "test", "--concurrency=3"]
  }
  if (name === "build") return ["bun", "run", "script/build.ts", "--single", "--skip-install"]
  throw new Error("fase desconhecida: " + name)
}

function cwdFor(name: string): string {
  return name === "build" ? path.join(root, "packages", "cli") : root
}

function runCmd(argv: string[], cwd: string, timeoutMs: number): Promise<{ code: number | null; signal: string | null; seconds: number; timedOut: boolean }> {
  return new Promise((resolve) => {
    const t0 = performance.now()
    const child = spawn(argv[0], argv.slice(1), { cwd, stdio: "inherit", env: process.env })
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill("SIGKILL") } catch {}
    }, timeoutMs)
    child.on("error", () => {
      clearTimeout(timer)
      resolve({ code: null, signal: null, seconds: (performance.now() - t0) / 1000, timedOut })
    })
    child.on("exit", (code, signal) => {
      clearTimeout(timer)
      resolve({ code, signal, seconds: (performance.now() - t0) / 1000, timedOut })
    })
  })
}

function runCapture(argv: string[], cwd: string, timeoutMs: number): Promise<{ code: number | null; timedOut: boolean; out: string }> {
  return new Promise((resolve) => {
    const child = spawn(argv[0], argv.slice(1), { cwd, stdio: ["ignore", "pipe", "pipe"] })
    let out = ""
    child.stdout?.on("data", (d) => { out += d.toString() })
    child.stderr?.on("data", (d) => { out += d.toString() })
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill("SIGKILL") } catch {}
    }, timeoutMs)
    child.on("error", () => { clearTimeout(timer); resolve({ code: null, timedOut, out }) })
    child.on("exit", (code) => { clearTimeout(timer); resolve({ code, timedOut, out }) })
  })
}

async function runStage(name: string, budget: number, prebuild: boolean, base: string): Promise<Stage> {
  process.stdout.write("\n> " + name + " (orcamento " + budget + "s)\n")
  const r = await runCmd(commandFor(name, prebuild, base), cwdFor(name), budget * 1000)
  const ok = !r.timedOut && r.code === 0
  const note = r.timedOut ? "excedeu " + budget + "s" : ok ? undefined : "exit " + (r.code ?? String(r.signal))
  const seconds = +r.seconds.toFixed(1)
  console.log((ok ? "OK " : "FALHOU ") + name + " " + seconds + "s" + (note ? " - " + note : ""))
  return { name, ok, seconds, budget, note }
}


async function stageCompactionGuard(budget: number): Promise<Stage> {
  const name = "compaction"
  process.stdout.write("\n> " + name + " (orcamento " + budget + "s)\n")
  const t0 = performance.now()
  const r = await runCapture([process.execPath, "packages/core/script/compaction-guard.ts"], root, budget * 1000)
  const ok = !r.timedOut && r.code === 0
  const seconds = +((performance.now() - t0) / 1000).toFixed(1)
  const note = r.timedOut ? "excedeu " + budget + "s" : ok ? undefined : "exit " + (r.code ?? "null")
  const last = (r.out || "").trim().split(/\r?\n/).slice(-4).join(" | ")
  console.log((ok ? "OK " : "FALHOU ") + name + " " + seconds + "s" + (note ? " - " + note : ""))
  if (!ok && last) console.log(last)
  if (!ok) bugProblems.push("compaction-guard falhou: " + (last || note || "erro"))
  return { name, ok, seconds, budget, note: ok ? undefined : (last || note) }
}
async function stageBugStage(budget: number): Promise<Stage> {
  const name = "bugs"
  process.stdout.write("\n> " + name + " (orcamento " + budget + "s)\n")
  const t0 = performance.now()
  const v = validateBugs(root)
  bugProblems = v.problems
  const ok = v.problems.length === 0
  const seconds = +((performance.now() - t0) / 1000).toFixed(1)
  console.log((ok ? "OK " : "FALHOU ") + name + " " + seconds + "s - " + v.count + " registro(s)")
  for (const p of v.problems) console.log("   - " + p)
  return { name, ok, seconds, budget }
}

async function stageArtifact(budget: number): Promise<Stage> {
  const name = "artifact"
  process.stdout.write("\n> " + name + " (orcamento " + budget + "s)\n")
  const t0 = performance.now()
  const target = "cli-" + (process.platform === "win32" ? "windows" : process.platform) + "-" + process.arch
  const bin = path.join(root, "packages", "cli", "dist", target, "bin", process.platform === "win32" ? "makai.exe" : "makai")
  const fail = (msg: string): Stage => {
    console.log("FALHOU " + name + " - " + msg)
    return { name, ok: false, seconds: +((performance.now() - t0) / 1000).toFixed(1), budget, note: msg }
  }
  if (!fs.existsSync(bin)) return fail("binario ausente em " + path.relative(root, bin) + "; rode o build")
  const size = fs.statSync(bin).size
  const fd = fs.openSync(bin, "r")
  const head = Buffer.alloc(2)
  fs.readSync(fd, head, 0, 2, 0)
  fs.closeSync(fd)
  const elf = head[0] === 0x7f && head[1] === 0x45
  const mz = head[0] === 0x4d && head[1] === 0x5a
  if (process.platform === "win32" ? !mz : !elf) return fail("magic do executavel invalido")
  const r = await runCapture([bin, "--version"], root, 20000)
  if (r.timedOut) return fail("--version nao respondeu em 20s")
  if (r.code !== 0) return fail("--version saiu " + r.code)
  if (!/v\d+\.\d+/.test(r.out)) return fail("--version sem versao na saida: " + JSON.stringify(r.out.slice(0, 80)))
  artifactInfo = { path: path.relative(root, bin), bytes: size }
  const seconds = +((performance.now() - t0) / 1000).toFixed(1)
  console.log("OK " + name + " " + seconds + "s - " + (size / 1073741824).toFixed(2) + " GB, " + JSON.stringify(r.out.trim().split("\n")[0]))
  return { name, ok: true, seconds, budget }
}

function validateBugs(base: string): { problems: string[]; count: number } {
  const bugsDir = path.join(base, "docs", "agents", "bugs")
  const problems: string[] = []
  let count = 0
  if (!fs.existsSync(bugsDir)) return { problems: ["falta " + path.relative(base, bugsDir) + "/"], count }
  for (const f of fs.readdirSync(bugsDir)) {
    if (!f.endsWith(".md") || f.toLowerCase() === "readme.md") continue
    count++
    const text = fs.readFileSync(path.join(bugsDir, f), "utf8")
    const fields: Record<string, string> = {}
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*[-*]\s*\**([^*:]+?)\**\s*:\s*(.*)$/)
      if (m) fields[m[1].trim().toLowerCase()] = m[2].trim()
    }
    if (!/^#\s+/m.test(text)) problems.push(f + ": falta titulo (# ...)")
    for (const k of ["sintoma", "causa", "status"]) if (!fields[k]) problems.push(f + ": falta campo \"" + k + "\"")
    const st = (fields["status"] ?? "").toLowerCase()
    if (st && ["aberto", "corrigido", "upstream", "ignorado"].indexOf(st) < 0) problems.push(f + ": status invalido \"" + fields["status"] + "\"")
    if (st === "corrigido") {
      const t = fields["teste de regressao"]
      if (!t) problems.push(f + ": status corrigido sem \"teste de regressao\"")
      else {
        const clean = t.split(String.fromCharCode(96)).join("").trim()
        const rel = clean.split(/\s+/)[0]
        if (!fs.existsSync(path.join(base, rel))) problems.push(f + ": teste de regressao inexistente: " + rel)
      }
      if (!fields["corrigido em"]) problems.push(f + ": status corrigido sem \"corrigido em\"")
    }
  }
  return { problems, count }
}

function compare(prev: Run | null, cur: Run): { problems: string[]; warnings: string[] } {
  const problems: string[] = []
  const warnings: string[] = []
  if (!prev) return { problems, warnings }
  const pm = new Map(prev.stages.map((s) => [s.name, s]))
  for (const s of cur.stages) {
    const p = pm.get(s.name)
    if (!p) continue
    if (p.ok && !s.ok) problems.push("regressao: " + s.name + " passava e agora falha")
    if (s.ok && s.seconds > p.seconds * 1.75 + 15) warnings.push(s.name + " ficou " + (s.seconds / Math.max(p.seconds, 0.1)).toFixed(1) + "x mais lento (" + p.seconds + "s -> " + s.seconds + "s)")
  }
  if (prev.artifact && cur.artifact) {
    const d = (cur.artifact.bytes - prev.artifact.bytes) / prev.artifact.bytes
    if (Math.abs(d) > 0.05) warnings.push("binario mudou " + (d * 100).toFixed(1) + "% (" + prev.artifact.bytes + " -> " + cur.artifact.bytes + " bytes)")
  }
  return { problems, warnings }
}

function readPrevious(): Run | null {
  try {
    const lines = fs.readFileSync(historyFile, "utf8").split("\n").map((l) => l.trim()).filter(Boolean)
    if (!lines.length) return null
    return JSON.parse(lines[lines.length - 1]) as Run
  } catch {
    return null
  }
}

function writeHistory(run: Run) {
  fs.mkdirSync(path.dirname(historyFile), { recursive: true })
  fs.appendFileSync(historyFile, JSON.stringify(run) + "\n")
}

function writeSummary(run: Run, prev: Run | null) {
  const L: string[] = []
  L.push("# Gate de qualidade", "")
  L.push("Ultima execucao: " + run.at + " - commit " + run.commit + " - " + (run.ok ? "OK" : "FALHOU"), "")
  L.push("| fase | resultado | tempo | orcamento |", "|---|---|---|---|")
  for (const s of run.stages) L.push("| " + s.name + " | " + (s.ok ? "ok" : "FALHOU") + " | " + s.seconds + "s | " + s.budget + "s |")
  if (run.artifact) L.push("", "Binario: " + run.artifact.path + " (" + (run.artifact.bytes / 1073741824).toFixed(2) + " GB)")
  L.push("", "## Comparacao com a execucao anterior")
  if (!prev) L.push("- sem historico anterior")
  else {
    const changed: string[] = []
    const pm = new Map(prev.stages.map((s) => [s.name, s]))
    for (const s of run.stages) {
      const p = pm.get(s.name)
      if (p) changed.push("- " + s.name + ": " + p.seconds + "s -> " + s.seconds + "s")
    }
    if (prev.artifact && run.artifact) changed.push("- binario: " + prev.artifact.bytes + " -> " + run.artifact.bytes + " bytes")
    if (!changed.length) changed.push("- nada comparavel")
    L.push(...changed)
  }
  L.push("", "## Problemas")
  if (run.problems.length) for (const p of run.problems) L.push("- " + p)
  else L.push("- nenhum")
  L.push("", "## Avisos")
  if (run.warnings.length) for (const w of run.warnings) L.push("- " + w)
  else L.push("- nenhum")
  L.push("")
  fs.mkdirSync(path.dirname(summaryFile), { recursive: true })
  fs.writeFileSync(summaryFile, L.join("\n"))
}

function printRun(run: Run) {
  console.log("\n================ GATE ================")
  for (const s of run.stages) console.log("  " + (s.ok ? "ok    " : "FALHOU") + " " + s.name + " (" + s.seconds + "s/" + s.budget + "s)")
  if (run.problems.length) {
    console.log("\nProblemas:")
    for (const p of run.problems) console.log("  - " + p)
  }
  if (run.warnings.length) {
    console.log("\nAvisos:")
    for (const w of run.warnings) console.log("  - " + w)
  }
  console.log("\nResultado: " + (run.ok ? "OK" : "FALHOU") + " - historico em docs/agents/gate-history.jsonl, resumo em docs/agents/GATE.md")
}

function desc(name: string): string {
  const m: Record<string, string> = { lint: "oxlint + ast-grep + docs", typecheck: "bun turbo typecheck", bugs: "valida docs/agents/bugs", compaction: "guard de invariantes da compaction (nao remover)", build: "build Linux --single", artifact: "executavel + --version", tests: "bun turbo test" }
  return m[name] || ""
}

function printPlan() {
  const b = loadBudgets()
  console.log("Fases do gate (ordem de execucao):")
  for (const name of ORDER) console.log("  " + name.padEnd(10) + " " + (b[name] ?? DEFAULT_BUDGETS[name]) + "s  " + desc(name))
  console.log("\nPadrao: lint, typecheck, bugs, build, artifact")
  console.log("--prebuild: lint:changed + typecheck dos pacotes afetados + bugs + compaction (sem build)")
  console.log("--quick: bugs, compaction, artifact   --with-tests: inclui tests   --only a,b   --no-build")
  console.log("--base <ref>: comparar contra <ref> (padrao HEAD)")
}

function selfTest(): boolean {
  let ok = true
  const check = (name: string, cond: boolean) => {
    console.log((cond ? "PASS " : "FAIL ") + name)
    if (!cond) ok = false
  }
  const prev: Run = { at: "", commit: "", ok: true, problems: [], warnings: [], stages: [{ name: "lint", ok: true, seconds: 10, budget: 300 }] }
  const cur: Run = { at: "", commit: "", ok: false, problems: [], warnings: [], stages: [{ name: "lint", ok: false, seconds: 12, budget: 300 }] }
  check("detecta regressao (passava, agora falha)", compare(prev, cur).problems.some((p) => p.indexOf("lint") >= 0))
  const prev2: Run = { at: "", commit: "", ok: true, problems: [], warnings: [], stages: [{ name: "build", ok: true, seconds: 10, budget: 900 }] }
  const cur2: Run = { at: "", commit: "", ok: true, problems: [], warnings: [], stages: [{ name: "build", ok: true, seconds: 60, budget: 900 }] }
  check("avisa lentidao (10s -> 60s)", compare(prev2, cur2).warnings.length > 0)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gate-bugs-"))
  fs.mkdirSync(path.join(tmp, "docs", "agents", "bugs"), { recursive: true })
  fs.writeFileSync(path.join(tmp, "docs", "agents", "bugs", "a.md"), "# x\n\n- Sintoma: y\n- Causa: z\n- Status: corrigido\n- Corrigido em: foo\n- Teste de regressao: nao-existe.ts\n")
  check("rejeita corrigido com teste inexistente", validateBugs(tmp).problems.some((p) => p.indexOf("inexistente") >= 0))
  fs.writeFileSync(path.join(tmp, "ok.ts"), "")
  fs.writeFileSync(path.join(tmp, "docs", "agents", "bugs", "a.md"), "# x\n\n- Sintoma: y\n- Causa: z\n- Status: corrigido\n- Corrigido em: foo\n- Teste de regressao: ok.ts\n")
  check("aceita corrigido com teste existente", validateBugs(tmp).problems.length === 0)
  fs.rmSync(tmp, { recursive: true, force: true })
  return ok
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes("--plan")) { printPlan(); return }
  if (args.includes("--self-test")) { process.exit(selfTest() ? 0 : 1) }

  let only: string[] | null = null
  const eq = args.find((a) => a.startsWith("--only="))
  const i = args.indexOf("--only")
  if (eq) only = eq.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean)
  else if (i >= 0 && args[i + 1]) only = args[i + 1].split(",").map((s) => s.trim()).filter(Boolean)

  const prebuild = args.includes("--prebuild") || args.includes("--fast")
  const base = baseRef(args)
  let selected: string[]
  if (only) selected = ORDER.filter((s) => only!.includes(s))
  else if (args.includes("--quick")) selected = ["bugs", "compaction", "artifact"]
  else if (prebuild) {
    selected = ["lint", "typecheck", "bugs", "compaction"]
    if (args.includes("--with-tests")) selected.push("tests")
  } else {
    selected = ["lint", "typecheck", "bugs", "compaction", "build", "artifact"]
    if (args.includes("--with-tests")) selected.push("tests")
  }
  if (args.includes("--no-build")) selected = selected.filter((s) => s !== "build")
  if (!selected.length) {
    console.error("nenhuma fase selecionada")
    process.exit(2)
  }

  const budgets = loadBudgets()
  const stages: Stage[] = []
  for (const name of selected) {
    const budget = budgets[name] ?? DEFAULT_BUDGETS[name] ?? 600
    if (name === "bugs") { stages.push(await stageBugStage(budget)); continue }
    if (name === "compaction") { stages.push(await stageCompactionGuard(budget)); continue }
    if (name === "artifact") { stages.push(await stageArtifact(budget)); continue }
    const st = name === "bugs" ? await stageBugStage(budget) : name === "artifact" ? await stageArtifact(budget) : await runStage(name, budget, prebuild, base)
    stages.push(st)
  }

  const problems: string[] = []
  const warnings: string[] = []
  for (const p of bugProblems) problems.push("bugs: " + p)
  const run: Run = { at: new Date().toISOString(), commit: gitCommit(), ok: false, stages, artifact: artifactInfo, problems: [], warnings: [] }
  const prev = readPrevious()
  const cmp = compare(prev, run)
  for (const p of cmp.problems) problems.push(p)
  for (const w of cmp.warnings) warnings.push(w)
  for (const s of stages) if (!s.ok) problems.push("fase " + s.name + " falhou" + (s.note ? ": " + s.note : ""))
  run.problems = problems
  run.warnings = warnings
  run.ok = problems.length === 0

  writeHistory(run)
  writeSummary(run, prev)
  printRun(run)

  process.exit(run.ok ? 0 : 1)
}

main()
