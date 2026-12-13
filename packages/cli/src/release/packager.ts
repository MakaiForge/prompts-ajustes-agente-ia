import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { discoverMcpServers } from "../mcp-registry"
import { loadReleaseTarget } from "./manifest"
import type { ReleaseTargetManifest } from "./types"

export type PackFileEntry = {
  path: string
  source?: string
  category: "core" | "mcp" | "agent" | "knowledge" | "script" | "config" | "external-deps-index" | "other"
  platform: string
  size: number
  sha256: string
  included: boolean
  reason?: string
}

export type PackPlan = {
  ok: boolean
  target: ReleaseTargetManifest
  targetPath: string
  stagingRoot: string
  outDir: string
  packageName: string
  version: string
  files: PackFileEntry[]
  excluded: PackFileEntry[]
  missingRequired: string[]
  missingMcps: string[]
  errors: string[]
  warnings: string[]
  summary: { includedFiles: number; includedBytes: number; excludedFiles: number }
}

const DEFAULT_EXCLUDE = [
  /(^|\/)\.git(\/|$)/,
  /(^|\/)node_modules(\/|$)/,
  /(^|\/)\.cache(\/|$)/,
  /(^|\/)dist(\/|$)/, // dist is source-of-truth for cli binary include, handled explicitly; avoid accidental nested dist
  /(^|\/)\.turbo(\/|$)/,
  /(^|\/)__pycache__(\/|$)/,
  /(^|\/)\.pytest_cache(\/|$)/,
  /(^|\/)\.DS_Store$/,
  /(^|\/)Thumbs\.db$/,
  /(^|\/)\.env(\.|$)/,
  /(^|\/).*\.log$/,
  /(^|\/).*\.tmp$/,
  /(^|\/).*\.pem$/,
  /(^|\/).*\.key$/,
  /(^|\/).*id_rsa.*$/,
  /(^|\/)\.npmrc$/,
  /(^|\/)\.pypirc$/,
  /(^|\/)credentials.*\.json$/i,
  /(^|\/)config\.local\./,
  /(^|\/)state\/bootstrap\.json$/,
  /(^|\/)state\/.*\.db$/,
]

function sha256(buf: Buffer) {
  return createHash("sha256").update(buf).digest("hex")
}

function walk(dir: string, base = dir): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    const rel = path.relative(base, p).replace(/\\/g, "/")
    // never follow/package symlinks; they are security-sensitive and may be broken
    if (e.isSymbolicLink()) continue
    if (e.isDirectory()) out.push(...walk(p, base))
    else if (e.isFile()) out.push(rel)
  }
  return out
}

function categorize(rel: string): PackFileEntry["category"] {
  if (rel.startsWith("mcps/") || rel.includes("/mcps/")) return "mcp"
  if (rel.startsWith("agents/") || rel.includes("/agents/")) return "agent"
  if (rel.startsWith("knowledge/") || rel.includes("/knowledge/")) return "knowledge"
  if (rel.startsWith("scripts/") || rel.includes("/scripts/")) return "script"
  if (rel.startsWith("external-deps/") || rel.includes("/external-deps/")) return "external-deps-index"
  if (rel.endsWith(".json") || rel.endsWith(".jsonc") || rel.endsWith(".toml") || rel.endsWith(".yaml") || rel.endsWith(".yml")) return "config"
  return "core"
}

function shouldExclude(rel: string, extra: RegExp[] = []) {
  const all = [...DEFAULT_EXCLUDE, ...extra]
  for (const r of all) if (r.test(rel)) return r.toString()
  return undefined
}

function resolveSource(stagingRoot: string, source: string) {
  // source may be relative to stagingRoot or absolute
  if (path.isAbsolute(source)) return source
  return path.join(stagingRoot, source)
}

function normalizePkgName(name: string, version: string) {
  return name.replace(/<versao>/g, version)
}

export function planPackageComposition(opts: {
  targetPath: string
  stagingRoot: string
  version: string
  outDir?: string
  exclude?: string[]
  assetsRootForMcpCheck?: string
}): PackPlan {
  const target = loadReleaseTarget(opts.targetPath)
  const version = opts.version
  const outDir = opts.outDir ?? path.join(opts.stagingRoot, "release-packages")
  const packageName = normalizePkgName(target.packageName || `makai-${target.id}.zip`, version)
  const errors: string[] = []
  const warnings: string[] = []
  const missingRequired: string[] = []
  const files: PackFileEntry[] = []
  const excluded: PackFileEntry[] = []
  const extraExclude = (opts.exclude ?? []).map((s) => new RegExp(s))

  for (const inc of target.includes) {
    const src = resolveSource(opts.stagingRoot, inc.source)
    // special case: source contains {a,b} pattern
    const expanded = inc.source.includes("{") ? expandBraceSources(opts.stagingRoot, inc.source) : [src]
    let anyFound = false
    for (const srcPath of expanded) {
      if (!existsSync(srcPath)) continue
      anyFound = true
      const st = statSync(srcPath)
      if (st.isDirectory()) {
        for (const rel of walk(srcPath, srcPath)) {
          const full = path.join(srcPath, rel)
          const logical = path.join(inc.id, rel).replace(/\\/g, "/")
          const ex = shouldExclude(logical, extraExclude) || shouldExclude(rel, extraExclude)
          try {
            const stf = statSync(full)
            if (!stf.isFile()) continue
            const buf = readFileSync(full)
            const entry: PackFileEntry = {
              path: logical,
              source: path.relative(opts.stagingRoot, full).replace(/\\/g, "/"),
              category: categorize(logical),
              platform: `${target.os}-${target.arch}`,
              size: buf.length,
              sha256: sha256(buf),
              included: !ex,
              reason: ex ? `excluded:${ex}` : undefined,
            }
            ;(ex ? excluded : files).push(entry)
          } catch (e) {
            errors.push(`arquivo ilegível/ignorado: ${rel}: ${e instanceof Error ? e.message : String(e)}`)
            excluded.push({ path: logical, source: path.relative(opts.stagingRoot, full).replace(/\\/g, "/"), category: categorize(logical), platform: `${target.os}-${target.arch}`, size: 0, sha256: "", included: false, reason: "unreadable" })
          }
        }
      } else if (st.isFile()) {
        const logical = path.join(inc.id, path.basename(srcPath)).replace(/\\/g, "/")
        const ex = shouldExclude(logical, extraExclude)
        const buf = readFileSync(srcPath)
        const entry: PackFileEntry = {
          path: logical,
          source: path.relative(opts.stagingRoot, srcPath).replace(/\\/g, "/"),
          category: categorize(logical),
          platform: `${target.os}-${target.arch}`,
          size: buf.length,
          sha256: sha256(buf),
          included: !ex,
          reason: ex ? `excluded:${ex}` : undefined,
        }
        ;(ex ? excluded : files).push(entry)
      }
    }
    if (!anyFound) {
      const msg = `source ausente: ${inc.source}`
      if (inc.required) { missingRequired.push(msg); errors.push(`${inc.id}: ${msg}`) }
      else warnings.push(`${inc.id}: ${msg}`)
    }
  }

  // MCP presence check (before considering valid)
  const missingMcps: string[] = []
  const assetsRoot = opts.assetsRootForMcpCheck ?? (existsSync(path.join(opts.stagingRoot, "packages/cli/assets")) ? path.join(opts.stagingRoot, "packages/cli/assets") : undefined)
  if (assetsRoot && existsSync(path.join(assetsRoot, "mcps"))) {
    try {
      const report = discoverMcpServers({ dataHome: "/tmp/makai-pack-check", assetsRoot })
      for (const m of report.report.incomplete ?? []) missingMcps.push(typeof m === 'string' ? m : (m?.id ?? String(m)))
      if (missingMcps.length) errors.push(`MCPs incompletos: ${missingMcps.join(", ")}`)
    } catch (e) {
      warnings.push(`não foi possível validar MCPs: ${e instanceof Error ? e.message : String(e)}`)
    }
  } else {
    warnings.push("validação MCP ignorada (assetsRoot/mcps não encontrado no staging)")
  }

  // required file checks from target
  for (const f of target.validation?.files ?? []) {
    const has = files.some((e) => e.path.endsWith(f) || e.path === f)
    if (!has) warnings.push(`arquivo de validação não encontrado na composição: ${f}`)
  }

  const includedBytes = files.reduce((a, b) => a + b.size, 0)
  return {
    ok: errors.length === 0 && missingRequired.length === 0 && missingMcps.length === 0,
    target,
    targetPath: opts.targetPath,
    stagingRoot: opts.stagingRoot,
    outDir,
    packageName,
    version,
    files,
    excluded,
    missingRequired,
    missingMcps,
    errors,
    warnings,
    summary: { includedFiles: files.length, includedBytes, excludedFiles: excluded.length },
  }
}

function expandBraceSources(stagingRoot: string, source: string) {
  // supports simple "{a,b,c}" in a single segment
  const m = source.match(/^(.*)\{([^}]+)\}(.*)$/)
  if (!m) return [resolveSource(stagingRoot, source)]
  const parts = m[2].split(",").map((s) => s.trim()).filter(Boolean)
  return parts.map((p) => resolveSource(stagingRoot, `${m[1]}${p}${m[3]}`))
}

export function writeCompositionReport(plan: PackPlan, outFile: string) {
  mkdirSync(path.dirname(outFile), { recursive: true })
  writeFileSync(outFile, JSON.stringify({
    kind: "makai-package-composition-report",
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    ok: plan.ok,
    target: plan.target.id,
    version: plan.version,
    packageName: plan.packageName,
    summary: plan.summary,
    missingRequired: plan.missingRequired,
    missingMcps: plan.missingMcps,
    errors: plan.errors,
    warnings: plan.warnings,
    files: plan.files,
    excluded: plan.excluded,
  }, null, 2) + "\n")
  return outFile
}

export function createZipFromPlan(plan: PackPlan): { ok: boolean; zipPath?: string; sha256?: string; size?: number; error?: string } {
  if (!plan.ok) return { ok: false, error: "plano inválido; corrija erros antes de empacotar" }
  mkdirSync(plan.outDir, { recursive: true })
  const zipPath = path.join(plan.outDir, plan.packageName)
  // Build zip from a temp manifest dir structure by copying? No: avoid copy. Use zip with relative paths from staging is unsafe.
  // Conservative approach: create temp dir mirroring included logical paths.
  const tmp = path.join(plan.outDir, `.pack-${plan.target.id}-${Date.now()}`)
  mkdirSync(tmp, { recursive: true })
  try {
    for (const f of plan.files) {
      if (!f.source) continue
      const src = path.join(plan.stagingRoot, f.source)
      const dest = path.join(tmp, f.path)
      mkdirSync(path.dirname(dest), { recursive: true })
      writeFileSync(dest, readFileSync(src))
    }
    // write manifest inside package
    const manifestOut = {
      schemaVersion: 1,
      kind: "makai-package-manifest",
      target: plan.target.id,
      version: plan.version,
      os: plan.target.os,
      arch: plan.target.arch,
      distro: plan.target.distro,
      generatedAt: new Date().toISOString(),
      files: plan.files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256, category: f.category })),
    }
    writeFileSync(path.join(tmp, "PACKAGE-MANIFEST.json"), JSON.stringify(manifestOut, null, 2) + "\n")
    const r = spawnSync("zip", ["-qr", zipPath, "."], { cwd: tmp, encoding: "utf8" })
    if (r.status !== 0) return { ok: false, error: r.stderr || r.stdout || "zip falhou" }
    const buf = readFileSync(zipPath)
    return { ok: true, zipPath, sha256: sha256(buf), size: buf.length }
  } finally {
    try { spawnSync("rm", ["-rf", tmp]) } catch { /* best effort */ }
  }
}
