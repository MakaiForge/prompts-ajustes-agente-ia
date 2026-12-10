export * as MakaiAuditTools from "./audit.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { existsSync, promises as fs } from "node:fs"
import path from "node:path"

const SKIP = new Set([".git", "node_modules", "dist", "build", ".next", ".turbo", "target", "vendor", "__pycache__", ".cache", ".wine", ".makai-build-lab"])

async function walk(root: string, depth: number, out: string[]): Promise<void> {
  if (depth < 0) return
  let entries: import("node:fs").Dirent[]
  try { entries = await fs.readdir(root, { withFileTypes: true }) } catch { return }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP.has(e.name)) continue
    const full = path.join(root, e.name)
    if (e.isDirectory()) { out.push(full + "/"); await walk(full, depth - 1, out) }
    else if (e.isFile()) out.push(full)
  }
}

async function readText(file: string, max = 200_000) {
  const buf = await fs.readFile(file)
  if (buf.includes(0)) return null
  const text = buf.toString("utf8")
  return text.length > max ? text.slice(0, max) : text
}

const ScanInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Root dir (default .)" }),
  depth: Schema.optionalKey(Schema.Int).annotate({ description: "Max depth (default 4)" }),
  max: Schema.optionalKey(Schema.Int).annotate({ description: "Max entries (default 1200)" }),
})
const ScanOutput = Schema.Struct({ root: Schema.String, count: Schema.Int, entries: Schema.Array(Schema.String) })

const GrepInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Root dir (default .)" }),
  pattern: Schema.String.annotate({ description: "Regex pattern (JS)" }),
  glob: Schema.optionalKey(Schema.String).annotate({ description: "Optional substring file filter" }),
  maxMatches: Schema.optionalKey(Schema.Int).annotate({ description: "Max matches (default 200)" }),
})
const Match = Schema.Struct({ file: Schema.String, line: Schema.Int, text: Schema.String })
const GrepOutput = Schema.Struct({ root: Schema.String, pattern: Schema.String, matches: Schema.Array(Match), truncated: Schema.Boolean })

const KnowledgeInput = Schema.Struct({
  root: Schema.optionalKey(Schema.String).annotate({ description: "Knowledge root (default runtime/config/makai_coder/knowledge)" }),
})
const Issue = Schema.Struct({
  severity: Schema.String,
  file: Schema.String,
  line: Schema.optionalKey(Schema.Int),
  evidence: Schema.String,
  message: Schema.String,
  recommendation: Schema.String,
})
const KnowledgeOutput = Schema.Struct({ root: Schema.String, files: Schema.Int, issues: Schema.Array(Issue) })

const DepInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Repo root (default .)" }),
})
const DepOutput = Schema.Struct({
  root: Schema.String,
  manifests: Schema.Array(Schema.String),
  dependencies: Schema.Array(Schema.String),
  devDependencies: Schema.Array(Schema.String),
  scripts: Schema.Array(Schema.String),
})

const SecurityInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Root dir (default .)" }),
  maxMatches: Schema.optionalKey(Schema.Int).annotate({ description: "Max matches (default 200)" }),
})
const SecurityOutput = Schema.Struct({ root: Schema.String, findings: Schema.Array(Issue) })

const ImpactInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Root dir (default .)" }),
  symbol: Schema.String.annotate({ description: "Symbol/file/string to trace" }),
  maxMatches: Schema.optionalKey(Schema.Int).annotate({ description: "Max matches (default 200)" }),
})
const ImpactOutput = Schema.Struct({ root: Schema.String, symbol: Schema.String, matches: Schema.Array(Match), truncated: Schema.Boolean })

const ReportInput = Schema.Struct({
  title: Schema.String,
  scope: Schema.String,
  analyzed: Schema.Array(Schema.String),
  notAnalyzed: Schema.optionalKey(Schema.Array(Schema.String)),
  findings: Schema.Array(Issue),
  limitations: Schema.optionalKey(Schema.Array(Schema.String)),
})
const ReportOutput = Schema.Struct({
  title: Schema.String,
  scope: Schema.String,
  analyzed: Schema.Array(Schema.String),
  notAnalyzed: Schema.Array(Schema.String),
  findings: Schema.Array(Issue),
  limitations: Schema.Array(Schema.String),
  summary: Schema.Struct({ total: Schema.Int, high: Schema.Int, medium: Schema.Int, low: Schema.Int }),
})

export const Plugin = {
  id: "opencode.tool.audit",
  effect: Effect.fn("MakaiAuditTools.Plugin")(function* (ctx: Context) {
    yield* ctx.tool.transform((editor) => {
      editor.add({
        name: "scan_repo",
        description: "Read-only repo scan (filtered tree). Use for repo/architecture audits.",
        input: ScanInput, output: ScanOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.path ?? ".")
            const entries: string[] = []
            await walk(root, Math.max(0, Math.min(8, input.depth ?? 4)), entries)
            const rel = entries.slice(0, Math.max(1, Math.min(5000, input.max ?? 1200))).map((p) => p.startsWith(root) ? p.slice(root.length + 1) || "." : p)
            return { output: { root, count: rel.length, entries: rel } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "grep_evidence",
        description: "Read-only regex evidence search with file/line matches.",
        input: GrepInput, output: GrepOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.path ?? ".")
            const re = new RegExp(input.pattern, "i")
            const max = Math.max(1, Math.min(1000, input.maxMatches ?? 200))
            const entries: string[] = []
            await walk(root, 8, entries)
            const files = entries.filter((p) => !p.endsWith("/")).filter((p) => !input.glob || p.includes(input.glob))
            const matches: { file: string; line: number; text: string }[] = []
            for (const f of files) {
              if (matches.length >= max) break
              const text = await readText(f).catch(() => null)
              if (!text) continue
              const lines = text.split(/\r?\n/)
              for (let i = 0; i < lines.length && matches.length < max; i++) {
                if (re.test(lines[i])) matches.push({ file: f.startsWith(root) ? f.slice(root.length + 1) : f, line: i + 1, text: lines[i].slice(0, 400) })
              }
            }
            return { output: { root, pattern: input.pattern, matches, truncated: matches.length >= max } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "knowledge_consistency",
        description: "Read-only knowledge/AGENTS audit: broken local refs, missing files, duplicate headings, TODO/contradiction markers.",
        input: KnowledgeInput, output: KnowledgeOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.root ?? "runtime/config/makai_coder/knowledge")
            const entries: string[] = []
            await walk(root, 6, entries)
            const files = entries.filter((p) => p.endsWith(".md"))
            const issues: { severity: string; file: string; line?: number; evidence: string; message: string; recommendation: string }[] = []
            for (const f of files) {
              const text = await readText(f).catch(() => null)
              if (!text) continue
              const rel = f.startsWith(root) ? f.slice(root.length + 1) : f
              const lines = text.split(/\r?\n/)
              const seen = new Map<string, number>()
              for (let i = 0; i < lines.length; i++) {
                const line = lines[i]
                const h = line.match(/^(#{1,6})\s+(.+)/)
                if (h) {
                  const key = h[2].trim().toLowerCase()
                  if (seen.has(key)) issues.push({ severity: "low", file: rel, line: i + 1, evidence: line.slice(0, 200), message: `Heading duplicado: "${h[2].trim()}"`, recommendation: "Consolidar ou renomear seção para evitar ambiguidade." })
                  else seen.set(key, i + 1)
                }
                const ref = line.match(/\b(knowledge\/[A-Za-z0-9_./-]+\.md|AGENTS\.md|runtime\/config\/[A-Za-z0-9_./-]+)\b/)
                if (ref) {
                  const target = ref[1]
                  const candidates = [path.resolve(root, "..", target), path.resolve(root, target), path.resolve(process.cwd(), target)]
                  const exists = await Promise.all(candidates.map((c) => fs.stat(c).then(() => true).catch(() => false)))
                  if (!exists.some(Boolean)) issues.push({ severity: "medium", file: rel, line: i + 1, evidence: line.slice(0, 240), message: `Referência potencialmente quebrada: ${target}`, recommendation: "Confirmar caminho real ou atualizar referência." })
                }
                if (/\b(TODO|FIXME|contradi|obsoleto|deprecated)\b/i.test(line)) issues.push({ severity: "low", file: rel, line: i + 1, evidence: line.slice(0, 240), message: "Marcador de atenção/possível inconsistência", recommendation: "Revisar item e confirmar se ainda é válido." })
              }
            }
            return { output: { root, files: files.length, issues: issues.slice(0, 500) } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "dependency_surface",
        description: "Read-only dependency/manifest surface (package.json workspaces/scripts/deps).",
        input: DepInput, output: DepOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.path ?? ".")
            const manifests: string[] = []
            const deps = new Set<string>()
            const dev = new Set<string>()
            const scripts = new Set<string>()
            for (const name of ["package.json", "bun.lock", "pnpm-workspace.yaml", "turbo.json"]) {
              if (existsSync(path.join(root, name))) manifests.push(name)
            }
            const pkgPath = path.join(root, "package.json")
            if (existsSync(pkgPath)) {
              const pkg = JSON.parse(await fs.readFile(pkgPath, "utf8"))
              for (const k of Object.keys(pkg.dependencies ?? {})) deps.add(k)
              for (const k of Object.keys(pkg.devDependencies ?? {})) dev.add(k)
              for (const k of Object.keys(pkg.scripts ?? {})) scripts.add(k)
            }
            return { output: { root, manifests, dependencies: [...deps].sort(), devDependencies: [...dev].sort(), scripts: [...scripts].sort() } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "security_surface",
        description: "Read-only security surface scan (secrets/private keys/eval/exec patterns) with evidence.",
        input: SecurityInput, output: SecurityOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.path ?? ".")
            const patterns: Array<[RegExp, string, string]> = [
              [/-----BEGIN (RSA|EC|OPENSSH|PRIVATE) KEY-----/, "high", "Possível chave privada no código"],
              [/\b(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/, "high", "Possível segredo/token hardcoded"],
              [/\beval\s*\(/, "medium", "Uso de eval"],
              [/\bchild_process\.(exec|execSync)\s*\(/, "medium", "Execução de shell; revisar sanitização"],
              [/\b(password|secret|token)\s*[:=]\s*["'][^"']{6,}["']/, "medium", "Possível credencial hardcoded"],
            ]
            const entries: string[] = []
            await walk(root, 8, entries)
            const files = entries.filter((p) => !p.endsWith("/"))
            const findings: { severity: string; file: string; line?: number; evidence: string; message: string; recommendation: string }[] = []
            const max = Math.max(1, Math.min(1000, input.maxMatches ?? 200))
            for (const f of files) {
              if (findings.length >= max) break
              const text = await readText(f).catch(() => null)
              if (!text) continue
              const rel = f.startsWith(root) ? f.slice(root.length + 1) : f
              const lines = text.split(/\r?\n/)
              for (let i = 0; i < lines.length && findings.length < max; i++) {
                for (const [re, sev, msg] of patterns) {
                  if (re.test(lines[i])) findings.push({ severity: sev, file: rel, line: i + 1, evidence: lines[i].slice(0, 240), message: msg, recommendation: "Confirmar se é falso positivo; remover segredo/usar env/validar input." })
                }
              }
            }
            return { output: { root, findings } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "change_impact",
        description: "Read-only impact scan: find references to symbol/file/string.",
        input: ImpactInput, output: ImpactOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.tryPromise({
          try: async () => {
            const root = path.resolve(input.path ?? ".")
            const needle = input.symbol
            const max = Math.max(1, Math.min(1000, input.maxMatches ?? 200))
            const entries: string[] = []
            await walk(root, 8, entries)
            const files = entries.filter((p) => !p.endsWith("/"))
            const matches: { file: string; line: number; text: string }[] = []
            for (const f of files) {
              if (matches.length >= max) break
              const text = await readText(f).catch(() => null)
              if (!text || !text.includes(needle)) continue
              const lines = text.split(/\r?\n/)
              for (let i = 0; i < lines.length && matches.length < max; i++) {
                if (lines[i].includes(needle)) matches.push({ file: f.startsWith(root) ? f.slice(root.length + 1) : f, line: i + 1, text: lines[i].slice(0, 400) })
              }
            }
            return { output: { root, symbol: needle, matches, truncated: matches.length >= max } }
          },
          catch: (e) => new ToolFailure({ message: String(e) }),
        }),
      })

      editor.add({
        name: "make_report",
        description: "Normalize audit report structure (evidence-first).",
        input: ReportInput, output: ReportOutput, options: { namespace: "audit", codemode: true },
        execute: (input) => Effect.succeed({
          output: {
            title: input.title, scope: input.scope, analyzed: input.analyzed,
            notAnalyzed: input.notAnalyzed ?? [], findings: input.findings,
            limitations: input.limitations ?? ["Análise baseada em evidências coletadas; não prova formal."],
            summary: { total: input.findings.length, high: input.findings.filter((f) => f.severity === "high").length, medium: input.findings.filter((f) => f.severity === "medium").length, low: input.findings.filter((f) => f.severity === "low").length },
          },
        }),
      })
    })
  }),
}
