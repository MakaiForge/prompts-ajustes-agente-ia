import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, linkSync, lstatSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { discoverMcpServers, buildManagedMcpConfig } from "./mcp-registry"

/**
 * Makai Bootstrap (resumo de funcionamento)
 * - Roda no startup do CLI/TUI (bootstrapMakai) e instala/verifica assets gerenciados.
 * - Manifesto: packages/cli/assets/manifest.json (copiado no build). Estado: ~/.local/share/makai/state/bootstrap.json.
 * - Fluxo por abertura: SCAN (verifica binários/arquivos/deps do SO; sem popup) -> INSTALL/REPAIR (só o que falta/quebrou) -> VERIFY.
 * - Progresso: ~/.local/share/makai/state/bootstrap-progress.json (phase scan/install/verify, current/total, percent 0-100).
 * - Deps do sistema (kind=system-deps, optional): Linux usa apt/dnf/pacman/zypper/emerge com autorização popup (pkexec/kdesu/gksudo/terminal+sudo); Windows usa winget elevado (UAC). Retry limitado para evitar spam.
 * - Nunca embute segredos; não sobrescreve config do usuário sem merge seguro. Build Lab externo audita antes de release.
 */
type ManifestComponent = {
  enabled?: boolean
  kind?: string
  required?: boolean
  files?: string[]
  dirs?: string[]
  platforms?: Record<string, string>
  os?: string | string[]
  url?: string | Record<string, string>
  sha256?: string | Record<string, string>
  archive?: "tar.gz" | "zip" | "raw"
  extractTo?: string
  bin?: string | string[] | Record<string, string | string[]>
  bins?: string[] | Record<string, string[]>
  license?: string
  description?: string
  manifestUrl?: string
  artifactId?: string
  target?: string
  merge?: boolean
  thirdparty_id?: string
}

type Manifest = {
  version: number
  components?: Record<string, ManifestComponent>
  mcp_catalog?: string
  inventory?: string
  thirdparty?: { catalogs?: Record<string, string>; release_base?: string }
}

type ComponentState = { ok: boolean; at: string; detail?: string; version?: number; skipped?: boolean }
type State = {
  version: number
  installedAt: string
  updatedAt: string
  components: Record<string, ComponentState>
}

type ProgressEvent = {
  type: "start" | "component" | "done" | "error"
  at: string
  phase?: "scan" | "install" | "verify" | "download" | "deps"
  component?: string
  status?: "pending" | "installing" | "ok" | "failed" | "skipped"
  message?: string
  current?: number
  total?: number
  percent?: number
  bytesDone?: number
  bytesTotal?: number
  speedBps?: number
  etaSec?: number | null
}

type BootstrapOpts = {
  onProgress?: (e: ProgressEvent) => void
  force?: boolean
  only?: string[]
  // Routine progress (start/skip/ok/done) stays quiet unless the caller renders it or asks for it; errors always print.
  quiet?: boolean
  // True on first opening (no bootstrap state yet). Debootstrap uses it to run the download app before prepare/configure.
  firstBoot?: boolean
  // Emit structured JSON events (one per line) for UI/automation.
  json?: boolean
}

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

function configHome() {
  return process.env.MAKAICODE_CONFIG_DIR ?? process.env.OPENCODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "makai")
}

function stateFile() {
  return path.join(dataHome(), "state", "bootstrap.json")
}
function progressFile() {
  return path.join(dataHome(), "state", "bootstrap-progress.json")
}
function lockFile() {
  return path.join(dataHome(), "state", "install.lock")
}

function readJson<T>(file: string): T | undefined {
  try { return JSON.parse(readFileSync(file, "utf8")) as T } catch {}
}

function writeJson(file: string, value: unknown) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + ".tmp-" + process.pid
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", "utf8")
  renameSync(tmp, file)
}

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  purple: "\x1b[38;2;167;139;250m",
  blue: "\x1b[38;2;96;165;250m",
  cyan: "\x1b[38;2;34;211;238m",
  green: "\x1b[38;2;52;211;153m",
  amber: "\x1b[38;2;251;191;36m",
  red: "\x1b[38;2;251;113;133m",
  gray: "\x1b[38;2;148;163;184m",
  bg: "\x1b[48;2;20;16;40m",
}

function bar(pct: number, width = 28) {
  const p = Math.max(0, Math.min(100, pct))
  const filled = Math.round((p / 100) * width)
  const empty = width - filled
  return `${ANSI.blue}${"█".repeat(filled)}${ANSI.dim}${"░".repeat(empty)}${ANSI.reset}`
}

let bootHeaderPrinted = false
function emit(opts: BootstrapOpts | undefined, e: ProgressEvent) {
  const pct = typeof e.percent === "number" ? e.percent : e.total && e.total > 0 && e.current ? Math.round((e.current / e.total) * 100) : e.type === "done" ? 100 : undefined
  const ev = pct !== undefined ? { ...e, percent: pct } : e
  try { writeJson(progressFile(), ev) } catch {}
  try { opts?.onProgress?.(ev) } catch {}
  if (opts?.json) {
    try { process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), source: "bootstrap", ...ev }) + "\n") } catch {}
  }
  const st = ev.status as ProgressEvent["status"]
  const interesting = ev.type === "error" || ev.type === "start" || ev.type === "done" || st === "failed" || (ev.phase === "install" && (st === "installing" || st === "ok")) || (ev.phase === "scan" && (st as string) === "failed")
  if (opts?.quiet && !opts.onProgress && !interesting) return
  const tty = !!process.stderr.isTTY && !opts?.quiet
  const phase = ev.phase === "scan" ? "scan" : ev.phase === "install" ? "install" : ev.phase === "verify" ? "verify" : "boot"
  const status = ev.status === "installing" ? (ev.phase === "scan" ? "verificando" : ev.phase === "verify" ? "validando" : "instalando") : ev.status === "ok" ? "ok" : ev.status === "failed" ? "falhou" : ev.status === "skipped" ? "pulado" : ev.type === "start" ? "iniciando" : ev.type === "done" ? "concluído" : ev.type === "error" ? "erro" : (ev.status ?? ev.type)
  if (tty) {
    if (!bootHeaderPrinted) {
      bootHeaderPrinted = true
      const logo = [
        `${ANSI.purple}${ANSI.bold}  ███╗   ███╗ █████╗ ██╗  ██╗ █████╗ ██╗${ANSI.reset}`,
        `${ANSI.blue}${ANSI.bold}  ████╗ ████║██╔══██╗██║ ██╔╝██╔══██╗██║${ANSI.reset}`,
        `${ANSI.cyan}${ANSI.bold}  ██╔████╔██║███████║█████╔╝ ███████║██║${ANSI.reset}`,
        `${ANSI.blue}${ANSI.bold}  ██║╚██╔╝██║██╔══██║██╔═██╗ ██╔══██║██║${ANSI.reset}`,
        `${ANSI.purple}${ANSI.bold}  ██║ ╚═╝ ██║██║  ██║██║  ██╗██║  ██║██║${ANSI.reset}`,
        `${ANSI.dim}  ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝${ANSI.reset}`,
      ]
      process.stderr.write(`\n${logo.join("\n")}\n`)
      process.stderr.write(`${ANSI.gray}  bootstrap glass${ANSI.reset}${ANSI.dim}  ·  scan · install · verify${ANSI.reset}\n`)
      process.stderr.write(`${ANSI.dim}  ────────────────────────────────────────────${ANSI.reset}\n`)
    }
    const p = pct ?? 0
    const color = ev.status === "failed" ? ANSI.red : ev.status === "ok" ? ANSI.green : ev.status === "skipped" ? ANSI.amber : ANSI.cyan
    const name = (ev.component ?? phase).padEnd(22).slice(0, 22)
    const msg = (ev.message ?? status).slice(0, 42)
    process.stderr.write(`  ${ANSI.purple}◆${ANSI.reset} ${ANSI.gray}${phase.padEnd(7)}${ANSI.reset} ${bar(p, 24)} ${ANSI.bold}${String(p).padStart(3)}%${ANSI.reset} ${color}${name}${ANSI.reset} ${ANSI.dim}${msg}${ANSI.reset}\n`)
    if (ev.type === "done" || ev.type === "error") {
      process.stderr.write(`${ANSI.dim}  ────────────────────────────────────────────${ANSI.reset}\n`)
    }
    return
  }
  const prefix = pct !== undefined ? `[${ev.current ?? ev.total ?? 0}/${ev.total ?? 0} ${pct}%] ` : ""
  const msg = ev.component
    ? `[makai] ${prefix}${status}: ${ev.component}${ev.message ? ` - ${ev.message}` : ""}`
    : `[makai] ${prefix}${status}${ev.message ? `: ${ev.message}` : ""}`
  process.stderr.write(msg + "\n")
}

function acquireLock(): (() => void) | undefined {
  const f = lockFile()
  mkdirSync(path.dirname(f), { recursive: true })
  try {
    if (existsSync(f)) {
      const prev = readJson<{ pid?: number; at?: string }>(f)
      const pid = prev?.pid
      if (pid && pid !== process.pid) {
        try { process.kill(pid, 0); return } catch {}
      }
    }
    writeFileSync(f, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + "\n", "utf8")
    return () => { try { const cur = readJson<{ pid?: number }>(f); if (cur?.pid === process.pid) rmSync(f, { force: true }) } catch {} }
  } catch {}
}

let embedded: string | null | undefined

// Older builds left a full extraction (several GB) behind on every rebuild. Delete only directories that are
// clearly extractions (they carry manifest.json), are not the one in use, and are stale; keep the newest few so
// switching between two binaries does not delete each other's cache and re-extract 8 GB on every boot.
const ASSET_PRUNE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const ASSET_PRUNE_KEEP_RECENT = 2

function pruneBootstrapAssets(parent: string, keep: string) {
  let names: string[]
  try { names = readdirSync(parent) } catch { return }
  const candidates: { name: string; mtime: number }[] = []
  for (const name of names) {
    if (name === keep) continue
    const dir = path.join(parent, name)
    try {
      const st = lstatSync(dir)
      if (!st.isDirectory() || !existsSync(path.join(dir, "manifest.json"))) continue
      candidates.push({ name, mtime: st.mtimeMs })
    } catch {}
  }
  candidates.sort((a, b) => b.mtime - a.mtime)
  const now = Date.now()
  candidates.forEach((c, i) => {
    const fresh = now - c.mtime < ASSET_PRUNE_MAX_AGE_MS
    if (fresh && i < ASSET_PRUNE_KEEP_RECENT) return
    try { rmSync(path.join(parent, c.name), { recursive: true, force: true }) } catch {}
  })
}

async function embeddedAssetsRoot() {
  if (embedded !== undefined) return embedded ?? undefined
  embedded = null
  try {
    // @ts-ignore - virtual module provided by build
    const mod = await import("virtual:makai-bootstrap-assets") as { default?: () => Uint8Array | undefined }
    const bytes = mod?.default?.()
    if (!bytes?.length) return
    const key = typeof Bun !== "undefined" ? Bun.hash(bytes).toString(16) : String(bytes.length)
    const dir = path.join(dataHome(), "bootstrap-assets", key)
    const marker = path.join(dir, ".ok")
    const manifest = path.join(dir, "manifest.json")
    if (existsSync(marker) && existsSync(manifest)) { embedded = dir; pruneBootstrapAssets(path.dirname(dir), key); return dir }
    mkdirSync(dir, { recursive: true })
    const archive = path.join(os.tmpdir(), `makai-bootstrap-${process.pid}-${Date.now()}.tar.gz`)
    process.stderr.write("[makai] [0/0 0%] extraindo arquivos embutidos (primeiro boot)...\n")
    writeFileSync(archive, bytes)
    const r = spawnSync("tar", ["-xzf", archive, "-C", dir], { stdio: "ignore" })
    try { rmSync(archive, { force: true }) } catch {}
    if (r.status === 0 && existsSync(manifest)) {
      try { writeFileSync(marker, "ok") } catch {}
      embedded = dir
      pruneBootstrapAssets(path.dirname(dir), key)
      return dir
    }
  } catch {}
  return
}

export async function resolveAssetsRoot() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    path.resolve(here, "../assets"),
    path.resolve(path.dirname(process.execPath), "assets"),
    path.resolve(path.dirname(process.execPath), "../assets"),
  ]
  for (const c of candidates) if (existsSync(path.join(c, "manifest.json"))) return c
  return embeddedAssetsRoot()
}

const PRESERVE_BASENAMES = new Set(["makai.json", "makai.jsonc", "opencode.jsonc", "opencode.json", "config.json"])

function copyFile(src: string, dst: string, opts?: { preserve?: boolean }) {
  mkdirSync(path.dirname(dst), { recursive: true })
  if (opts?.preserve && existsSync(dst)) return
  if (PRESERVE_BASENAMES.has(path.basename(dst)) && existsSync(dst)) return
  cpSync(src, dst, { force: true })
}

function copyDir(src: string, dst: string) {
  if (!existsSync(src)) return
  mkdirSync(dst, { recursive: true })
  cpSync(src, dst, { recursive: true, force: true })
}

// The payload identity must not depend on the extraction directory name: the dist binary reads ./assets while the
// source/dev build extracts into bootstrap-assets/<hash>, so keying on path.basename(root) made every dev<->dist
// switch re-sync all ~8 GB. Hash manifest.json + inventory.json instead: identical for the same payload everywhere,
// and different when the payload changes. Bump manifest.version when editing mcps without touching those files.
export function payloadKey(root: string, version: number | string): string {
  const hash = (s: string) => {
    let h = 2166136261 >>> 0
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 }
    return h.toString(16)
  }
  let id = String(version)
  for (const name of ["manifest.json", "inventory.json"]) {
    try { id += ":" + hash(readFileSync(path.join(root, name), "utf8")) } catch { id += ":?" }
  }
  return id
}

// The embedded MCP payload is ~8 GB over ~230k files. Rewriting all of it on every boot left the process in disk
// wait (state D, ~2% CPU) for minutes. Skip when the fingerprint is unchanged; otherwise sync only the files whose
// size/mtime differ, preferring hardlinks when source and destination share a filesystem (no data written).
function syncMcps(root: string, version: number | string) {
  const src = path.join(root, "mcps")
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "mcps")
  const marker = path.join(dataHome(), "state", "mcps.json")
  const fingerprint = payloadKey(root, version)
  if (readJson<{ fingerprint?: string }>(marker)?.fingerprint === fingerprint && existsSync(dst)) return
  syncTree(src, dst)
  chmodScripts(dst)
  writeJson(marker, { fingerprint, at: new Date().toISOString() })
}

// Managed Python backend code for file-based conversation storage.
// Code lives under dataHome()/lib/makai-storage (replaceable); conversation data lives under dataHome()/chats.
function syncMakaiStorage(root: string, version: number | string) {
  const src = path.join(root, "makai-storage")
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "lib", "makai-storage")
  const marker = path.join(dataHome(), "state", "makai-storage.json")
  const fingerprint = payloadKey(root, version)
  if (readJson<{ fingerprint?: string }>(marker)?.fingerprint === fingerprint && existsSync(path.join(dst, "makai_storage", "server.py"))) return
  rmSync(dst, { recursive: true, force: true })
  syncTree(src, dst)
  writeJson(marker, { fingerprint, at: new Date().toISOString(), src })
}

// Managed Python toolbridge package (makai.toolbridge.*) — used by Python tool backend.
// Code lives under dataHome()/lib/makai-python (replaceable).
function syncMakaiPython(root: string, version: number | string) {
  const src = path.join(root, "makai-python")
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "lib", "makai-python")
  const marker = path.join(dataHome(), "state", "makai-python.json")
  const fingerprint = payloadKey(root, version)
  if (readJson<{ fingerprint?: string }>(marker)?.fingerprint === fingerprint && existsSync(path.join(dst, "makai", "toolbridge", "server.py"))) return
  rmSync(dst, { recursive: true, force: true })
  syncTree(src, dst)
  writeJson(marker, { fingerprint, at: new Date().toISOString(), src })
}

function syncTree(src: string, dst: string) {
  mkdirSync(dst, { recursive: true })
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name)
    const to = path.join(dst, entry.name)
    if (entry.isDirectory()) {
      syncTree(from, to)
      continue
    }
    try {
      if (entry.isSymbolicLink()) {
        const target = readlinkSync(from)
        let current: string | undefined
        try { current = lstatSync(to).isSymbolicLink() ? readlinkSync(to) : undefined } catch {}
        if (current !== target) {
          rmSync(to, { force: true })
          symlinkSync(target, to)
        }
        continue
      }
      const s = statSync(from)
      let d: ReturnType<typeof lstatSync> | undefined
      try { d = lstatSync(to) } catch {}
      if (d && !d.isSymbolicLink() && d.size === s.size && Math.abs(Number(d.mtimeMs) - Number(s.mtimeMs)) < 1) continue
      mkdirSync(path.dirname(to), { recursive: true })
      rmSync(to, { force: true })
      try {
        linkSync(from, to)
      } catch {
        cpSync(from, to, { force: true })
      }
    } catch {}
  }
}

function platformKey() {
  const osname = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "darwin" : "linux"
  const arch = process.arch === "arm64" ? "arm64" : "x64"
  return `${osname}-${arch}`
}

function installConfigPack(root: string, comp: ManifestComponent, targetBase: string) {
  for (const rel of comp.files ?? []) {
    const src = path.join(root, rel)
    if (!existsSync(src)) continue
    const target = rel.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
    const dst = path.join(targetBase, target)
    // Never overwrite the user's live config with the template: it holds their providers, MCPs and settings.
    if ((path.basename(target) === "makai.jsonc" || path.basename(target) === "opencode.jsonc") && existsSync(dst)) continue
    copyFile(src, dst)
  }
  for (const rel of comp.dirs ?? []) {
    const src = path.join(root, rel)
    if (!existsSync(src)) continue
    const target = rel.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
    copyDir(src, path.join(targetBase, target))
  }
}

function chmodScripts(dir: string) {
  if (!existsSync(dir)) return
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) chmodScripts(p)
    else if (/\.(sh|py|cmd|ps1|bat)$/i.test(e.name) || !/\./.test(e.name)) { try { if (process.platform !== "win32") chmodSync(p, 0o755) } catch {} }
  }
}

function installScriptPack(root: string, comp: ManifestComponent) {
  const base = path.join(dataHome(), "scripts")
  for (const rel of comp.files ?? []) {
    const src = path.join(root, rel)
    if (!existsSync(src)) continue
    const target = rel.replace(/^scripts\//, "")
    const dst = path.join(base, target)
    copyFile(src, dst)
    try { if (process.platform !== "win32") chmodSync(dst, 0o755) } catch {}
  }
  for (const rel of comp.dirs ?? []) {
    const src = path.join(root, rel)
    if (!existsSync(src)) continue
    const target = rel.replace(/^scripts\//, "")
    const dst = path.join(base, target)
    copyDir(src, dst)
    chmodScripts(dst)
    if (rel === "mcp-bin" || target === "mcp-bin") {
      const alt = path.join(dataHome(), "mcp-bin")
      copyDir(src, alt)
      chmodScripts(alt)
      const local = path.join(base, "local", "mcp-bin")
      copyDir(src, local)
      chmodScripts(local)
    }
  }
}

// MCPs extras: copia os bundles para <DATA>/mcps/<id>/bin e gera o wrapper em scripts/local/mcp-bin,
// que deriva tudo de MAKAICODE_DATA_DIR (nada de caminho fixo).
function installMcpBundle(root: string, id: string, comp: ManifestComponent) {
  const src = path.join(root, "mcps", id, "bin")
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "mcps", id, "bin")
  mkdirSync(dst, { recursive: true })
  const listed = Array.isArray(comp.bins) ? comp.bins : comp.bins?.[platformKey()]
  for (const name of listed ?? readdirSync(src)) {
    const file = path.join(src, name)
    if (!existsSync(file)) continue
    copyFile(file, path.join(dst, name))
    try { if (process.platform !== "win32") chmodSync(path.join(dst, name), 0o755) } catch {}
  }
  const wrapperDir = path.join(dataHome(), "scripts", "local", "mcp-bin")
  mkdirSync(wrapperDir, { recursive: true })
  // Derive launcher names from the component's own JS entries. Writing a fixed ["aleph-mcp","gsd-mcp"]
  // list made every later mcp-bundle (code-quality, web-dev) overwrite the extras launchers with its
  // own id, so the wrapper ended up pointing at a non-existent <id>/bin/aleph-mcp.js.
  const bundleBins = (Array.isArray(comp.bins) ? comp.bins : comp.bins?.[platformKey()]) ?? []
  for (const bin of bundleBins) {
    if (!bin.endsWith(".js")) continue
    if (!existsSync(path.join(dst, bin))) continue
    const name = bin.slice(0, -3)
    const wrapper = path.join(wrapperDir, name + ".sh")
    writeFileSync(
      wrapper,
      [
        "#!/usr/bin/env bash",
        "set -euo pipefail",
        'DH="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"',
        'exec "${MAKAICODE_BUN:-bun}" run "$DH/mcps/' + id + '/bin/' + bin + '" "$@"',
        "",
      ].join("\n"),
    )
    try { if (process.platform !== "win32") chmodSync(wrapper, 0o755) } catch {}
  }
}

function installManagedBinaries(root: string, comp: ManifestComponent, id: string, state: State) {
  const rel = comp.platforms?.[platformKey()]
  if (!rel) return
  const src = path.join(root, rel)
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "bin", path.basename(rel))
  mkdirSync(path.dirname(dst), { recursive: true })
  // Swap atomically: write beside the target and rename over it. A running service keeps the old
  // inode (Linux allows the rename); if the target is locked (ETXTBSY/EPERM/EBUSY on Windows), keep
  // the current binary and skip instead of failing the whole bootstrap.
  const tmp = dst + ".tmp-" + process.pid
  try {
    cpSync(src, tmp, { force: true })
    if (process.platform !== "win32") chmodSync(tmp, 0o755)
    renameSync(tmp, dst)
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: dst, version: state.version }
  } catch (e) {
    try { rmSync(tmp, { force: true }) } catch {}
    const code = (e as { code?: string }).code
    if (code === "ETXTBSY" || code === "EBUSY" || code === "EPERM" || code === "EACCES") {
      state.components[id] = { ok: true, at: new Date().toISOString(), detail: dst + " (mantido: em uso)", version: state.version }
      return
    }
    throw e
  }
}

function findFile(root: string, name: string, depth = 5): string | undefined {
  if (depth < 0 || !existsSync(root)) return
  let entries: string[]
  try { entries = readdirSync(root) } catch { return }
  for (const e of entries) {
    const p = path.join(root, e)
    let st: ReturnType<typeof statSync>
    try { st = statSync(p) } catch { continue }
    if (st.isFile() && e.toLowerCase() === name.toLowerCase()) return p
  }
  for (const e of entries) {
    const p = path.join(root, e)
    try { if (statSync(p).isDirectory()) { const f = findFile(p, name, depth - 1); if (f) return f } } catch {}
  }
}

function pickPlatform<T extends string | string[]>(v?: T | Record<string, T>): T | undefined {
  if (!v) return
  if (typeof v === "string" || Array.isArray(v)) return v as T
  return (v as Record<string, T>)[platformKey()]
}

type ThirdPartyPackage = { id: string; kind?: string; required?: boolean; description?: string; url?: string; sha256?: string; archive?: string; target?: string; bins?: string[] | Record<string,string[]>; bin?: string | string[] | Record<string,string|string[]>; detect?: string[]; install?: { silent_args?: string[] }; linux_script?: string; note?: string; extractTo?: string }
type ThirdPartyCatalog = { schemaVersion: number; os?: string; arch?: string; distro?: string; packages?: ThirdPartyPackage[] }

function detectDistro() {
  const osName = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux"
  const arch = process.arch === "arm64" ? "arm64" : "x64"
  let distro = "generic"
  if (osName === "linux") {
    try {
      const txt = readFileSync("/etc/os-release", "utf8")
      const id = (txt.match(/^ID=(.*)$/m)?.[1] || "").trim().replace(/^"|"$/g, "").toLowerCase()
      const like = (txt.match(/^ID_LIKE=(.*)$/m)?.[1] || "").trim().replace(/^"|"$/g, "").toLowerCase()
      const has = (v: string) => id === v || like.split(/\s+/).includes(v)
      if (has("arch") || has("cachyos") || has("endeavouros") || has("manjaro")) distro = "arch"
      else if (has("ubuntu")) distro = "ubuntu"
      else if (has("debian")) distro = "debian"
      else if (has("fedora") || has("rhel")) distro = "fedora"
      else if (has("gentoo")) distro = "gentoo"
      else if (has("suse")) distro = "suse"
      else if (id) distro = id
    } catch {}
  }
  return { os: osName, arch, distro, key: `${osName}-${arch}` }
}

function readJsonSafe<T>(file: string): T | undefined { try { return JSON.parse(readFileSync(file, "utf8")) as T } catch { return undefined } }

function loadThirdPartyCatalog(root: string, manifest: Manifest): { catalog?: ThirdPartyCatalog; path?: string; source?: string; distro: ReturnType<typeof detectDistro> } {
  const d = detectDistro()
  const tp = (manifest as any).thirdparty as { catalogs?: Record<string, string> } | undefined
  const rel = tp?.catalogs?.[d.key]
  const candidates = [rel ? path.join(root, rel) : undefined, path.join(root, "thirdparty", `${d.key}.json`)].filter((p): p is string => !!p)
  for (const p of candidates) {
    const cat = readJsonSafe<ThirdPartyCatalog>(p)
    if (cat && Array.isArray(cat.packages)) return { catalog: cat, path: p, source: p, distro: d }
  }
  const cached = path.join(dataHome(), "state", "thirdparty-catalog.json")
  const cat = readJsonSafe<ThirdPartyCatalog>(cached)
  if (cat && Array.isArray(cat.packages)) return { catalog: cat, path: cached, source: cached, distro: d }
  return { distro: d }
}

function thirdPartyPkg(catalog: ThirdPartyCatalog | undefined, id: string): ThirdPartyPackage | undefined {
  if (!catalog?.packages) return undefined
  return catalog.packages.find((p) => p?.id === id)
}

function runThirdPartyDownloader(catalogPath: string, opts?: BootstrapOpts, root?: string) {
  const dest = path.join(dataHome(), "downloads", "thirdparty")
  mkdirSync(dest, { recursive: true })
  const isWin = process.platform === "win32"
  const name = isWin ? "download-thirdparty.cmd" : "download-thirdparty.sh"
  const scripts = [
    path.join(dataHome(), "scripts", name),
    path.join(dataHome(), "scripts", "local", name),
    ...(root ? [path.join(root, "scripts", name)] : []),
  ]
  const chosen = scripts.find((p) => existsSync(p))
  if (!chosen) return { ok: false, detail: `downloader não encontrado: ${scripts[0]}` }
  emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: "thirdparty", status: "installing", message: `baixando pacotes de terceiros (${path.basename(chosen)})` })
  const r = isWin
    ? spawnSync("cmd.exe", ["/c", chosen, catalogPath, dest], { stdio: "inherit" })
    : spawnSync("bash", [chosen, catalogPath, dest], { stdio: "inherit" })
  return { ok: r.status === 0, detail: r.status === 0 ? `downloads em ${dest}` : `downloader falhou (exit ${r.status})` }
}

function runDownloadApp(manifestPath: string, catalogPath: string | undefined, opts?: BootstrapOpts, root?: string) {
  // Debootstrap delegates "download everything that must be downloaded" to the download app.
  // After downloads finish, Debootstrap prepares/configures components.
  const dest = path.join(dataHome(), "downloads")
  mkdirSync(dest, { recursive: true })
  const isWin = process.platform === "win32"
  const name = isWin ? "download-all.cmd" : "download-all.sh"
  const scripts = [
    path.join(dataHome(), "scripts", name),
    path.join(dataHome(), "scripts", "local", name),
    ...(root ? [path.join(root, "scripts", name)] : []),
  ]
  const chosen = scripts.find((p) => existsSync(p))
  if (!chosen) {
    // Fallback: legacy thirdparty downloader only.
    if (catalogPath) return runThirdPartyDownloader(catalogPath, opts, root)
    return { ok: false, detail: `download app não encontrado: ${scripts[0]}` }
  }
  emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: "download", status: "installing", message: `baixando tudo (${path.basename(chosen)})` })
  const args = [chosen, manifestPath, catalogPath ?? "none", dest]
  const r = isWin
    ? spawnSync("cmd.exe", ["/c", ...args], { stdio: "inherit" })
    : spawnSync("bash", args, { stdio: "inherit" })
  return { ok: r.status === 0, detail: r.status === 0 ? `downloads em ${dest}` : `download app falhou (exit ${r.status})` }
}

async function installThirdPartyPackage(pkg: ThirdPartyPackage, state: State, opts?: BootstrapOpts, root?: string) {
  const id = pkg.id
  if (pkg.kind === "file-list-manifest" && pkg.url) {
    await installFileListPack(pkg.url, id, state, opts)
    return
  }
  if (pkg.kind === "file-list" && Array.isArray((pkg as any).files)) {
    const files = (pkg as any).files as Array<{url:string;sha256?:string;dest?:string;unpack?:string;unpack_to?:string}>
    for (const f of files) {
      if (!f.url || f.url.startsWith("TODO")) continue
      const dest = path.join(dataHome(), f.dest ?? path.join("downloads","thirdparty",id,path.basename(new URL(f.url).pathname)))
      mkdirSync(path.dirname(dest), { recursive: true })
      if (!existsSync(dest)) {
        emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando ${f.url}` })
        const res = await fetch(f.url)
        if (!res.ok) throw new Error(`download failed ${res.status} ${f.url}`)
        writeFileSync(dest, new Uint8Array(await res.arrayBuffer()))
      }
      if (f.sha256 && !f.sha256.startsWith("RELEASE_FILL_REQUIRED") && !f.sha256.startsWith("TODO")) {
        const got = await sha256File(dest)
        if (got !== f.sha256.toLowerCase()) throw new Error(`sha256 mismatch for ${id}:${f.dest ?? f.url}`)
      }
      if (f.unpack === "zip" && f.unpack_to) {
        const out = path.join(dataHome(), f.unpack_to)
        mkdirSync(out, { recursive: true })
        const cmd = process.platform === "win32"
          ? ["powershell", "-NoProfile", "-Command", `Expand-Archive -Force -LiteralPath '${dest.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}'`]
          : ["unzip", "-oq", dest, "-d", out]
        const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "ignore" })
        if (r.status !== 0) throw new Error(`extract failed for ${id}:${dest}`)
      }
    }
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: `file-list (${files.length})`, version: state.version }
    return
  }
  if (pkg.kind === "installer" && pkg.url) {
    const target = path.join(dataHome(), "downloads", "thirdparty", id, path.basename(new URL(pkg.url).pathname || `${id}.bin`))
    mkdirSync(path.dirname(target), { recursive: true })
    if (!existsSync(target)) {
      emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando ${pkg.url}` })
      const res = await fetch(pkg.url)
      if (!res.ok) throw new Error(`download failed ${res.status} ${pkg.url}`)
      writeFileSync(target, new Uint8Array(await res.arrayBuffer()))
    }
    if (pkg.sha256 && !pkg.sha256.startsWith("TODO")) {
      const got = await sha256File(target)
      if (got !== pkg.sha256.toLowerCase()) throw new Error(`sha256 mismatch for ${id}`)
    }
    if (process.platform === "win32") {
      const args = pkg.install?.silent_args ?? ["/S"]
      const r = runElevatedWindows(`Start-Process -FilePath '${target.replace(/'/g, "''")}' -ArgumentList @(${args.map((a) => `'${a.replace(/'/g, "''")}'`).join(',')}) -Verb RunAs -Wait`)
      if (r.status !== 0) throw new Error(`installer failed for ${id}`)
    }
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: target, version: state.version }
    return
  }
  if ((pkg.kind === "archive" || pkg.kind === "zip-venv") && pkg.url) {
    const url = pkg.url
    const expected = pkg.sha256 && !pkg.sha256.startsWith("TODO") ? pkg.sha256 : undefined
    const archive = pkg.archive ?? (url.endsWith(".zip") ? "zip" : url.endsWith(".tar.gz") || url.endsWith(".tgz") || url.endsWith(".tar.xz") ? "tar.gz" : "raw")
    const target = pkg.target ? (path.isAbsolute(pkg.target) ? pkg.target : path.join(dataHome(), pkg.target)) : path.join(dataHome(), "components", id)
    mkdirSync(target, { recursive: true })
    const tmp = mkdtempSync(path.join(os.tmpdir(), "makai-tp-"))
    const name = `download.${archive === "tar.gz" && url.endsWith(".tar.xz") ? "tar.xz" : archive}`
    const dl = path.join(tmp, name)
    emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando ${url}` })
    const res = await fetch(url)
    if (!res.ok) throw new Error(`download failed ${res.status} ${url}`)
    writeFileSync(dl, new Uint8Array(await res.arrayBuffer()))
    if (expected) {
      const got = await sha256File(dl)
      if (got !== expected.toLowerCase()) throw new Error(`sha256 mismatch for ${id}: ${got} != ${expected}`)
    }
    if (archive === "tar.gz" || name.endsWith(".tar.xz") || name.endsWith(".tgz")) {
      mkdirSync(target, { recursive: true })
      const flag = name.endsWith(".tar.xz") ? "-xJf" : "-xzf"
      const r = spawnSync("tar", [flag, dl, "-C", target], { stdio: "ignore" })
      if (r.status !== 0) throw new Error(`extract failed for ${id}`)
    } else if (archive === "zip") {
      mkdirSync(target, { recursive: true })
      const cmd = process.platform === "win32"
        ? ["powershell", "-NoProfile", "-Command", `Expand-Archive -Force -LiteralPath '${dl.replace(/'/g, "''")}' -DestinationPath '${target.replace(/'/g, "''")}'`]
        : ["unzip", "-oq", dl, "-d", target]
      const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "ignore" })
      if (r.status !== 0) throw new Error(`extract failed for ${id}`)
    } else {
      copyFileSync(dl, path.join(target, path.basename(new URL(url).pathname || id)))
    }
    try { rmSync(tmp, { recursive: true, force: true }) } catch {}
    // promote bins if requested
    const binSpec = pkg.bin ?? pkg.bins
    const wanted: string[] = Array.isArray(binSpec) ? (binSpec as string[]) : binSpec ? [binSpec as string] : []
    for (const b of wanted) {
      const src = path.isAbsolute(b) ? b : path.join(target, b)
      const found = existsSync(src) ? src : findFile(target, path.basename(b))
      if (found) { const dst = path.join(dataHome(), "bin", path.basename(found)); copyFile(found, dst); try { if (process.platform !== "win32") chmodSync(dst, 0o755) } catch {} }
    }
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: target, version: state.version }
    return
  }
  if (pkg.kind === "script" && pkg.linux_script && process.platform !== "win32") {
    const name = pkg.linux_script.replace(/^scripts\//, "")
    const candidates = [
      path.join(dataHome(), "scripts", name),
      path.join(dataHome(), "scripts", "local", name),
      ...(root ? [path.join(root, "scripts", name)] : []),
    ]
    const script = candidates.find((p) => existsSync(p))
    if (!script) throw new Error(`script não encontrado: ${name}`)
    if ((pkg as any).background) {
      const logDir = path.join(dataHome(), "log")
      mkdirSync(logDir, { recursive: true })
      const logFile = path.join(logDir, `${id}-bootstrap.log`)
      const child = Bun.spawn(["bash", script], { env: { ...process.env, MAKAICODE_DATA_DIR: dataHome() }, detached: true, stdin: "ignore", stdout: "ignore", stderr: "ignore" })
      try { child.unref() } catch {}
      state.components[id] = { ok: true, at: new Date().toISOString(), detail: `background (${pkg.linux_script}); log: ${logFile}`, version: state.version, skipped: true }
      return
    }
    const r = spawnSync("bash", [script], { stdio: "inherit", env: { ...process.env, MAKAICODE_DATA_DIR: dataHome() } })
    if (r.status !== 0) throw new Error(`script falhou: ${pkg.linux_script}`)
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: pkg.linux_script, version: state.version }
    return
  }
  if (pkg.kind === "uv-bootstrap") {
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: pkg.note ?? "managed by uv/setup", version: state.version, skipped: true }
    return
  }
  throw new Error(`unsupported thirdparty package kind: ${pkg.kind ?? "?"}`)
}


async function sha256File(file: string) {
  const hasher = new Bun.CryptoHasher("sha256")
  const fd = Bun.file(file)
  hasher.update(new Uint8Array(await fd.arrayBuffer()))
  return hasher.digest("hex")
}

async function installFileListPack(packUrl: string, id: string, state: State, opts?: BootstrapOpts) {
  emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando manifesto ${packUrl}` })
  const res = await fetch(packUrl, { headers: { "user-agent": "makai-bootstrap" } })
  if (!res.ok) throw new Error(`pack manifest failed ${res.status} ${packUrl}`)
  const pack = await res.json() as any
  const files = Array.isArray(pack?.files) ? pack.files : []
  if (!files.length) throw new Error(`pack manifest sem files: ${packUrl}`)
  const dh = dataHome()
  let i = 0
  for (const f of files) {
    i++
    const url = String(f.url ?? "")
    const sha = typeof f.sha256 === "string" ? f.sha256 : undefined
    const archive = f.archive ?? "raw"
    const dest = typeof f.dest === "string" ? path.join(dh, f.dest) : null
    const extractTo = typeof f.extractTo === "string" ? path.join(dh, f.extractTo) : null
    if (!url) continue
    emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", current: i, total: files.length, percent: Math.round((i/files.length)*100), message: `baixando ${f.id ?? path.basename(url)}` })
    const tmp = path.join(os.tmpdir(), `makai-dl-${Date.now()}-${Math.random().toString(16).slice(2)}`)
    const dlRes = await fetch(url)
    if (!dlRes.ok) throw new Error(`download failed ${dlRes.status} ${url}`)
    writeFileSync(tmp, new Uint8Array(await dlRes.arrayBuffer()))
    if (sha) {
      const got = await sha256File(tmp)
      if (got !== sha.toLowerCase()) { try { rmSync(tmp, { force: true }) } catch {}; throw new Error(`sha256 mismatch ${f.id ?? url}`) }
    }
    if (archive === "raw") {
      if (!dest) { try { rmSync(tmp, { force: true }) } catch {}; throw new Error(`raw file sem dest: ${f.id ?? url}`) }
      mkdirSync(path.dirname(dest), { recursive: true })
      copyFileSync(tmp, dest)
    } else if (archive === "zip") {
      const out = extractTo ?? dest ?? path.join(dh, "components", id)
      mkdirSync(out, { recursive: true })
      let r = spawnSync("unzip", ["-oq", tmp, "-d", out], { stdio: "ignore" })
      if (r.status !== 0 && process.platform === "win32") {
        r = spawnSync("powershell.exe", ["-NoProfile", "-Command", `Expand-Archive -LiteralPath '${tmp.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}' -Force`], { stdio: "ignore" })
      }
      if (r.status !== 0) r = spawnSync("tar", ["-xf", tmp, "-C", out], { stdio: "ignore" })
      if (r.status !== 0) throw new Error(`extract failed for ${f.id ?? url}`)
      // post steps
      if (f.post === "flatten_whisper_release") {
        const rel = path.join(out, "Release")
        if (existsSync(rel)) {
          for (const name of readdirSync(rel)) cpSync(path.join(rel, name), path.join(dh, "stt", name), { recursive: true })
        }
      }
      if (f.post === "flatten_ffmpeg_bin") {
        // find bin/ffmpeg.exe inside extracted dir
        const walk = (d: string): string[] => {
          const outp: string[] = []
          for (const e of readdirSync(d, { withFileTypes: true })) {
            const p = path.join(d, e.name)
            if (e.isDirectory()) outp.push(...walk(p))
            else if (/^(ffmpeg|ffprobe|ffplay)(\\.exe)?$/.test(e.name)) outp.push(p)
          }
          return outp
        }
        for (const p of walk(out)) {
          mkdirSync(path.join(dh, "bin"), { recursive: true })
          copyFileSync(p, path.join(dh, "bin", path.basename(p)))
        }
      }
    } else if (archive === "tar.gz") {
      const out = extractTo ?? dest ?? path.join(dh, "components", id)
      mkdirSync(out, { recursive: true })
      const r = spawnSync("tar", ["-xzf", tmp, "-C", out], { stdio: "ignore" })
      if (r.status !== 0) throw new Error(`extract failed for ${f.id ?? url}`)
    }
    try { rmSync(tmp, { force: true }) } catch {}
  }
  // normalize piper layout: if piper.exe ended up under tts/piper/piper.exe it's fine (desktop checks both)
  // also ensure whisper-cli.exe is in stt/
  const stt = path.join(dh, "stt")
  if (existsSync(stt)) {
    // move whisper-cli.exe from nested Release if still there
    const nested = path.join(stt, "Release", "whisper-cli.exe")
    if (existsSync(nested)) {
      for (const name of readdirSync(path.join(stt, "Release"))) cpSync(path.join(stt, "Release", name), path.join(stt, name), { recursive: true })
    }
  }
  state.components[id] = { ok: true, at: new Date().toISOString(), detail: `file-list pack (${files.length} arquivos)`, version: state.version }
}

async function installDownloadComponent(_root: string, id: string, comp: ManifestComponent, state: State, opts?: BootstrapOpts) {
  if (comp.manifestUrl) {
    emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `verificando manifesto ${comp.manifestUrl}` })
    // file-list manifest (deps simples: url+sha256+dest) — usado para packs Windows x64
    try {
      const probe = await fetch(comp.manifestUrl, { headers: { "user-agent": "makai-bootstrap" } })
      if (probe.ok) {
        const raw = await probe.json() as any
        if (Array.isArray(raw?.files)) {
          await installFileListPack(comp.manifestUrl, id, state, opts)
          return
        }
        // fallback: release manifest (artifacts[])
        if (Array.isArray(raw?.artifacts)) {
          const { downloadArtifact } = await import("./services/update-service")
          const osName = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux"
          const arch = process.arch === "arm64" ? "arm64" : "x64"
          const wantedId = comp.artifactId ? comp.artifactId.replace(/-(linux|windows|macos)-(x64|arm64)$/, `-${osName}-${arch}`) : undefined
          const dl = await downloadArtifact({ manifest: raw, os: osName as any, arch: arch as any, artifactId: wantedId })
          const target = comp.target ? (path.isAbsolute(comp.target) ? comp.target : path.join(dataHome(), comp.target)) : path.join(dataHome(), "components", id)
          mkdirSync(path.dirname(target), { recursive: true })
          const tmp = mkdtempSync(path.join(os.tmpdir(), "makai-pack-"))
          try {
            const fmt = dl.artifact.format ?? (dl.file.endsWith(".zip") ? "zip" : dl.file.endsWith(".tar.gz") ? "tar.gz" : "raw")
            if (fmt === "zip") {
              const r = spawnSync("unzip", ["-oq", dl.file, "-d", tmp], { stdio: "ignore" })
              if (r.status !== 0) throw new Error(`extract failed for ${id}`)
            } else if (fmt === "tar.gz") {
              const r = spawnSync("tar", ["-xzf", dl.file, "-C", tmp], { stdio: "ignore" })
              if (r.status !== 0) throw new Error(`extract failed for ${id}`)
            } else {
              mkdirSync(target, { recursive: true })
              copyFileSync(dl.file, path.join(target, path.basename(dl.file)))
            }
            if (fmt === "zip" || fmt === "tar.gz") {
              const entries = readdirSync(tmp)
              const payload = entries.length === 1 && statSync(path.join(tmp, entries[0]!)).isDirectory() ? path.join(tmp, entries[0]!) : tmp
              const backupRoot = path.join(dataHome(), "updates", "backups")
              mkdirSync(backupRoot, { recursive: true })
              if (existsSync(target)) {
                const backup = path.join(backupRoot, path.basename(target) + "-" + Date.now())
                renameSync(target, backup)
              }
              mkdirSync(path.dirname(target), { recursive: true })
              try { renameSync(payload, target) } catch { cpSync(payload, target, { recursive: true }) }
            }
          } finally {
            try { rmSync(tmp, { recursive: true, force: true }) } catch {}
          }
          state.components[id] = { ok: true, at: new Date().toISOString(), detail: target, version: state.version }
          return
        }
      }
    } catch (e) {
      // fall through to legacy url path if manifestUrl handling fails
      if (!comp.url) throw e
    }
    const { loadManifest, downloadArtifact } = await import("./services/update-service")
    const osName = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux"
    const arch = process.arch === "arm64" ? "arm64" : "x64"
    const loaded = await loadManifest(comp.manifestUrl)
    const wantedId = comp.artifactId ? comp.artifactId.replace(/-(linux|windows|macos)-(x64|arm64)$/, `-${osName}-${arch}`) : undefined
    const dl = await downloadArtifact({ manifest: loaded.manifest, os: osName as any, arch: arch as any, artifactId: wantedId })
    const target = comp.target ? (path.isAbsolute(comp.target) ? comp.target : path.join(dataHome(), comp.target)) : path.join(dataHome(), "components", id)
    mkdirSync(path.dirname(target), { recursive: true })
    const tmp = mkdtempSync(path.join(os.tmpdir(), "makai-pack-"))
    try {
      const fmt = dl.artifact.format ?? (dl.file.endsWith(".zip") ? "zip" : dl.file.endsWith(".tar.gz") ? "tar.gz" : "raw")
      if (fmt === "zip") {
        const r = spawnSync("unzip", ["-oq", dl.file, "-d", tmp], { stdio: "ignore" })
        if (r.status !== 0) throw new Error(`extract failed for ${id}`)
      } else if (fmt === "tar.gz") {
        const r = spawnSync("tar", ["-xzf", dl.file, "-C", tmp], { stdio: "ignore" })
        if (r.status !== 0) throw new Error(`extract failed for ${id}`)
      } else {
        mkdirSync(target, { recursive: true })
        copyFileSync(dl.file, path.join(target, path.basename(dl.file)))
      }
      if (fmt === "zip" || fmt === "tar.gz") {
        const entries = readdirSync(tmp)
        const payload = entries.length === 1 && statSync(path.join(tmp, entries[0]!)).isDirectory() ? path.join(tmp, entries[0]!) : tmp
        const backupRoot = path.join(dataHome(), "updates", "backups")
        mkdirSync(backupRoot, { recursive: true })
        if (existsSync(target)) {
          const backup = path.join(backupRoot, path.basename(target) + "-" + Date.now())
          renameSync(target, backup)
        }
        mkdirSync(path.dirname(target), { recursive: true })
        try { renameSync(payload, target) } catch { cpSync(payload, target, { recursive: true }) }
      }
    } finally {
      try { rmSync(tmp, { recursive: true, force: true }) } catch {}
    }
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: target, version: state.version }
    return
  }
  const url = pickPlatform(comp.url)
  if (!url) return
  const expected = pickPlatform(comp.sha256)
  const archive = comp.archive ?? (url.endsWith(".zip") ? "zip" : url.endsWith(".tar.gz") || url.endsWith(".tgz") || url.endsWith(".tar.xz") ? "tar.gz" : "raw")
  const target = path.join(dataHome(), "components", id)
  mkdirSync(target, { recursive: true })
  const rawBin = pickPlatform(comp.bin)
  const rawName = Array.isArray(rawBin) ? rawBin[0] : rawBin
  const name = archive === "raw" ? (rawName ?? path.basename(new URL(url).pathname || "download.bin")) : `download.${archive === "tar.gz" && url.endsWith(".tar.xz") ? "tar.xz" : archive}`
  const dl = path.join(target, name)
  emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando ${url}` })
  const res = await fetch(url)
  if (!res.ok) throw new Error(`download failed ${res.status} ${url}`)
  const total = Number(res.headers.get("content-length") || 0)
  if (res.body && total > 0) {
    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let got = 0
    let lastPct = -1
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) { chunks.push(value); got += value.length }
      const pct = total > 0 ? Math.floor((got / total) * 100) : 0
      if (pct !== lastPct && (pct === 100 || pct % 5 === 0)) {
        lastPct = pct
        const mb = (got / 1024 / 1024).toFixed(1)
        const mbTotal = (total / 1024 / 1024).toFixed(1)
        emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `baixando ${mb}/${mbTotal} MB (${pct}%)` })
      }
    }
    writeFileSync(dl, Buffer.concat(chunks))
  } else {
    writeFileSync(dl, new Uint8Array(await res.arrayBuffer()))
  }
  if (expected) {
    const got = await sha256File(dl)
    if (got !== expected.toLowerCase()) throw new Error(`sha256 mismatch for ${id}: ${got} != ${expected}`)
  }
  if (archive === "tar.gz" || name.endsWith(".tar.xz") || name.endsWith(".tgz")) {
    const out = comp.extractTo ? path.join(target, comp.extractTo) : target
    mkdirSync(out, { recursive: true })
    const flag = name.endsWith(".tar.xz") ? "-xJf" : "-xzf"
    const r = spawnSync("tar", [flag, dl, "-C", out], { stdio: "ignore" })
    if (r.status !== 0) throw new Error(`extract failed for ${id}`)
  } else if (archive === "zip") {
    const out = comp.extractTo ? path.join(target, comp.extractTo) : target
    mkdirSync(out, { recursive: true })
    const cmd = process.platform === "win32"
      ? ["powershell", "-NoProfile", "-Command", `Expand-Archive -Force -LiteralPath '${dl.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}'`]
      : ["unzip", "-oq", dl, "-d", out]
    const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "ignore" })
    if (r.status !== 0) throw new Error(`extract failed for ${id}`)
  } else {
    try { if (process.platform !== "win32") chmodSync(dl, 0o755) } catch {}
  }
  // promote bins
  const binSpec = pickPlatform(comp.bin) ?? pickPlatform(comp.bins)
  const wanted: string[] = Array.isArray(binSpec) ? binSpec : binSpec ? [binSpec] : []
  const promote = (src: string) => {
    if (!existsSync(src)) return
    const dst = path.join(dataHome(), "bin", path.basename(src))
    copyFile(src, dst)
    try { if (process.platform !== "win32") chmodSync(dst, 0o755) } catch {}
  }
  for (const b of wanted) {
    const src = path.isAbsolute(b) ? b : path.join(target, b)
    if (existsSync(src)) { promote(src); continue }
    // search extracted tree
    const found = findFile(target, path.basename(b))
    if (found) promote(found)
  }
  state.components[id] = { ok: true, at: new Date().toISOString(), detail: target, version: state.version }
}

type SystemPkgSpec = { manager: string; packages: string[]; check?: string[] }

function which(bin: string) {
  const cmd = process.platform === "win32" ? "where" : "which"
  const r = spawnSync(cmd, [bin], { stdio: "ignore" })
  return r.status === 0
}

function detectLinuxManager(): SystemPkgSpec["manager"] | undefined {
  if (which("apt-get")) return "apt"
  if (which("dnf")) return "dnf"
  if (which("pacman")) return "pacman"
  if (which("zypper")) return "zypper"
  if (which("emerge")) return "emerge"
  return
}

function linuxInstallCmd(manager: string, pkgs: string[]) {
  const q = pkgs.join(" ")
  if (manager === "apt") return `apt-get update && apt-get install -y ${q}`
  if (manager === "dnf") return `dnf install -y ${q}`
  if (manager === "pacman") return `pacman -S --needed --noconfirm ${q}`
  if (manager === "zypper") return `zypper --non-interactive install ${q}`
  if (manager === "emerge") return `emerge --ask=n --quiet-build=y ${q}`
  return
}

function runElevatedLinux(command: string) {
  // Prefer graphical auth popup (pkexec) so user sees prompt.
  if (which("pkexec")) return spawnSync("pkexec", ["bash", "-lc", command], { stdio: "inherit" })
  if (which("kdesu")) return spawnSync("kdesu", ["-c", command], { stdio: "inherit" })
  if (which("gksudo")) return spawnSync("gksudo", [command], { stdio: "inherit" })
  // fallback: run in terminal emulator so user can authorize
  const terms = [["x-terminal-emulator","-e"],["gnome-terminal","--"],["konsole","-e"],["xfce4-terminal","-e"],["xterm","-e"]] as const
  for (const [bin, flag] of terms) {
    if (which(bin)) return spawnSync(bin, [flag, "bash", "-lc", `sudo bash -lc ${JSON.stringify(command)}; echo; read -p 'Press Enter to close...'`], { stdio: "ignore" })
  }
  return spawnSync("sudo", ["bash", "-lc", command], { stdio: "inherit" })
}

function runElevatedWindows(command: string) {
  // Shows UAC elevation prompt.
  const ps = `Start-Process powershell -Verb RunAs -Wait -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-Command',${JSON.stringify(command)})`
  return spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], { stdio: "inherit" })
}

function installSystemDeps(id: string, comp: ManifestComponent, state: State, opts?: BootstrapOpts) {
  const checks = systemChecks(comp)
  const missing = checks.filter((b) => !which(b))
  if (checks.length > 0 && missing.length === 0) {
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: "already installed", version: state.version, skipped: true }
    return
  }


  if (process.platform === "win32") {
    const pkgs = (comp as any).windows?.winget as string[] | undefined
    if (!pkgs?.length) {
      state.components[id] = { ok: false, at: new Date().toISOString(), detail: "no windows package mapping", version: state.version }
      return
    }
    if (!which("winget")) {
      state.components[id] = { ok: false, at: new Date().toISOString(), detail: "winget not found; install manually: " + pkgs.join(", "), version: state.version }
      return
    }
    emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `winget install ${pkgs.join(", ")}` })
    for (const pkg of pkgs) {
      const r = runElevatedWindows(`winget install --accept-package-agreements --accept-source-agreements -e --id ${pkg}`)
      if (r.status !== 0) {
        state.components[id] = { ok: false, at: new Date().toISOString(), detail: `winget failed for ${pkg}`, version: state.version }
        return
      }
    }
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: "installed", version: state.version }
    return
  }

  if (process.platform === "linux") {
    const manager = detectLinuxManager()
    if (!manager) {
      state.components[id] = { ok: false, at: new Date().toISOString(), detail: "no supported package manager", version: state.version }
      return
    }
    const map = ((comp as any).linux ?? {}) as Record<string, string[]>
    const pkgs = map[manager]
    if (!pkgs?.length) {
      state.components[id] = { ok: false, at: new Date().toISOString(), detail: `no package mapping for ${manager}`, version: state.version }
      return
    }
    const cmd = linuxInstallCmd(manager, pkgs)
    if (!cmd) { state.components[id] = { ok: false, at: new Date().toISOString(), detail: "unsupported manager", version: state.version }; return }
    emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: cmd })
    const r = runElevatedLinux(cmd)
    if (r.status !== 0) {
      state.components[id] = { ok: false, at: new Date().toISOString(), detail: `install failed (${manager})`, version: state.version }
      return
    }
    const stillMissing = checks.filter((b) => !which(b))
    state.components[id] = { ok: stillMissing.length === 0 || checks.length === 0, at: new Date().toISOString(), detail: stillMissing.length ? `missing: ${stillMissing.join(",")}` : "installed", version: state.version }
    return
  }

  state.components[id] = { ok: true, at: new Date().toISOString(), detail: "unsupported platform", version: state.version, skipped: true }
}

function installUserDeps(id: string, comp: ManifestComponent & { linux_cmd?: string; windows_cmd?: string; check_bins?: string[] }, state: State, opts?: BootstrapOpts) {
  const checks = (Array.isArray(comp.check_bins) ? comp.check_bins : Array.isArray(comp.bin) ? comp.bin : []).map(String)
  const missing = checks.filter((b) => !which(b))
  if (missing.length === 0) {
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: "present", version: state.version }
    return
  }

  const isWin = process.platform === "win32"
  const cmd = isWin ? (comp as any).windows_cmd : (comp as any).linux_cmd
  if (typeof cmd !== "string" || !cmd.trim()) {
    state.components[id] = { ok: false, at: new Date().toISOString(), detail: `missing (no installer): ${missing.join(",")}`, version: state.version }
    return
  }

  emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: cmd })
  const r = isWin
    ? spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", cmd], { stdio: "inherit" })
    : spawnSync("bash", ["-lc", cmd], { stdio: "inherit", env: { ...process.env } })
  if (r.status !== 0) {
    state.components[id] = { ok: false, at: new Date().toISOString(), detail: `install failed: ${missing.join(",")}`, version: state.version }
    return
  }

  const stillMissing = checks.filter((b) => !which(b))
  // some installers place bins in ~/.local/bin or ~/.elan/bin; accept if command exists in common paths
  const home = os.homedir()
  const extra = [path.join(home, ".local", "bin"), path.join(home, ".elan", "bin"), path.join(home, ".cargo", "bin")]
  for (const p of extra) {
    if (existsSync(p)) {
      const cur = process.env.PATH ?? ""
      const parts = cur.split(path.delimiter).filter(Boolean)
      if (!parts.includes(p)) process.env.PATH = [p, ...parts].join(path.delimiter)
    }
  }
  const still = stillMissing.filter((b) => !which(b) && !extra.some((d) => existsSync(path.join(d, isWin ? `${b}.exe` : b))))
  state.components[id] = { ok: still.length === 0 || checks.length === 0, at: new Date().toISOString(), detail: still.length ? `missing after install: ${still.join(",")}` : "installed", version: state.version }
}

function audioArtifacts(data: string) {
  return [
    path.join(data, "tts", "piper", "piper"),
    path.join(data, "tts", "pt_BR-faber-medium.onnx"),
    path.join(data, "tts", "pt_BR-faber-medium.onnx.json"),
    path.join(data, "stt", "whisper-cli"),
    path.join(data, "stt", "ggml-small.bin"),
  ]
}

function missingAudioArtifacts(data: string) {
  return audioArtifacts(data).filter((file) => !existsSync(file))
}

function findAudioInstaller(root: string) {
  const candidates = [
    process.env.MAKAICODE_AUDIO_INSTALLER,
    path.join(dataHome(), "scripts", "install-audio-tools.sh"),
    path.join(root, "scripts", "install-audio-tools.sh"),
  ].filter((value): value is string => Boolean(value))
  return candidates.find((file) => existsSync(file))
}

function installAudioTools(root: string, id: string, state: State, opts?: BootstrapOpts) {
  if (process.env.MAKAICODE_AUDIO_AUTOINSTALL === "0") {
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: "auto-install desativado (MAKAICODE_AUDIO_AUTOINSTALL=0)", version: state.version, skipped: true }
    return
  }
  const data = dataHome()
  const missing = missingAudioArtifacts(data)
  if (missing.length === 0) {
    state.components[id] = { ok: true, at: new Date().toISOString(), detail: "ok", version: state.version }
    return
  }
  const installer = findAudioInstaller(root)
  if (!installer) {
    state.components[id] = { ok: false, at: new Date().toISOString(), detail: "instalador de áudio não encontrado (scripts/install-audio-tools.sh)", version: state.version }
    return
  }
  // Não bloquear o boot: compilar whisper + baixar modelos pode levar minutos.
  const stateDir = path.join(data, "state")
  const lock = path.join(stateDir, "audio-bootstrap.lock")
  try {
    mkdirSync(stateDir, { recursive: true })
    if (existsSync(lock)) {
      const pid = Number(readFileSync(lock, "utf8").trim())
      if (pid > 0) {
        try { process.kill(pid, 0); state.components[id] = { ok: true, at: new Date().toISOString(), detail: `instalação em andamento (pid ${pid})`, version: state.version, skipped: true }; return } catch {}
      }
    }
  } catch {}

  const logDir = path.join(data, "log")
  const logFile = path.join(logDir, "audio-bootstrap.log")
  try { mkdirSync(logDir, { recursive: true }) } catch {}
  try { writeFileSync(lock, String(process.pid)) } catch {}
  emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `instalando áudio em segundo plano (${missing.length} artefato(s) faltando)` })
  try {
    const child = Bun.spawn(["bash", installer], {
      env: { ...process.env, MAKAICODE_DATA_DIR: data },
      detached: true,
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
    })
    try { child.unref() } catch {}
    // Libera o lock quando o processo terminar (best-effort, detached).
    void child.exited.then((code) => {
      try {
        const line = `[${new Date().toISOString()}] bootstrap audio installer exited (code ${code})\n`
        appendFileSync(logFile, line)
      } catch {}
      try {
        if (existsSync(lock) && Number(readFileSync(lock, "utf8").trim()) === process.pid) rmSync(lock, { force: true })
      } catch {}
    }).catch(() => {
      try { if (existsSync(lock) && Number(readFileSync(lock, "utf8").trim()) === process.pid) rmSync(lock, { force: true }) } catch {}
    })
  } catch (err) {
    try { if (existsSync(lock)) rmSync(lock, { force: true }) } catch {}
    state.components[id] = { ok: false, at: new Date().toISOString(), detail: String(err instanceof Error ? err.message : err), version: state.version }
    return
  }
  state.components[id] = { ok: true, at: new Date().toISOString(), detail: `instalação em segundo plano (${missing.length} artefato(s)); log: ${logFile}`, version: state.version, skipped: true }
}

let _thirdPartyCatalog: { catalog?: ThirdPartyCatalog; path?: string; source?: string; distro: ReturnType<typeof detectDistro> } | undefined
function getThirdPartyCatalog(root: string, manifest: Manifest) {
  if (!_thirdPartyCatalog) _thirdPartyCatalog = loadThirdPartyCatalog(root, manifest)
  return _thirdPartyCatalog
}

function componentMatchesOs(comp: ManifestComponent) {
  const os = (comp as any).os
  if (!os) return true
  const list = Array.isArray(os) ? os : [os]
  const key = platformKey()
  const osName = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux"
  return list.some((v) => v === key || v === osName)
}

async function installComponent(root: string, id: string, comp: ManifestComponent, state: State, opts?: BootstrapOpts, manifest?: Manifest) {
  if (!componentMatchesOs(comp)) {
    state.components[id] = { ok: true, at: new Date().toISOString(), skipped: true, detail: `skipped (${platformKey()})`, version: state.version }
    return
  }
  if (comp.enabled === false) {
    state.components[id] = { ok: true, at: new Date().toISOString(), skipped: true, detail: "disabled", version: state.version }
    return
  }
  const tpId = (comp as any).thirdparty_id as string | undefined
  if (manifest && tpId) {
    const tp = getThirdPartyCatalog(root, manifest)
    const pkg = thirdPartyPkg(tp.catalog, tpId)
    if (pkg && (pkg.url || pkg.kind === "file-list-manifest" || pkg.kind === "script" || pkg.kind === "uv-bootstrap")) {
      emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", message: `third-party (${tp.distro.distro}/${tp.distro.key})${tp.source ? ` via ${path.basename(tp.source)}` : ""}` })
      await installThirdPartyPackage(pkg, state, opts, root)
      return
    }
  }
  if (comp.url || comp.manifestUrl) { await installDownloadComponent(root, id, comp, state, opts); return }
  const kind = comp.kind ?? id
  if (kind === "managed-service" || id === "opencode2api") { installManagedBinaries(root, comp, id, state); return }
  if (kind === "system-deps") {
    installSystemDeps(id, comp, state, opts)
    return
  }
  if (kind === "user-deps") {
    installUserDeps(id, comp as any, state, opts)
    return
  }
  if (kind === "audio-tools") {
    installAudioTools(root, id, state, opts)
    return
  }
  if (kind === "script-pack") {
    installScriptPack(root, comp)
    state.components[id] = { ok: true, at: new Date().toISOString(), version: state.version }
    return
  }
  if (kind === "mcp-bundle") {
    installMcpBundle(root, id, comp)
    state.components[id] = { ok: true, at: new Date().toISOString(), version: state.version }
    return
  }
  installConfigPack(root, comp, configHome())
  state.components[id] = { ok: true, at: new Date().toISOString(), version: state.version }
}

function writeManagedMcpConfig(assetsRoot?: string) {
  const dh = dataHome()
  // prefer installed mcps in dataHome; also use assets root (bootstrap/install context)
  const discovered = discoverMcpServers({ dataHome: dh, assetsRoot: assetsRoot ?? process.env.MAKAICODE_ASSETS_ROOT })
  const servers = buildManagedMcpConfig(discovered.servers)

  // attach availability metadata / disable missing local servers
  for (const [id, srv] of Object.entries(servers) as any[]) {
    const def = discovered.servers.find((s) => s.id === id)
    if (srv.type === "remote" || srv.type === "http") {
      srv._managed = { present: true, kind: "remote", from: def?.from }
      continue
    }
    const cmd = Array.isArray(srv.command) ? srv.command : []
    const entry = cmd.find((c: string) => typeof c === "string" && (c.includes("/") || c.includes("\\")))
    const real = entry && typeof entry === "string" && entry.startsWith("{env:MAKAICODE_DATA_DIR}")
      ? path.join(dh, entry.slice("{env:MAKAICODE_DATA_DIR}".length))
      : entry
    const present = def?.present ?? (real ? existsSync(real) : false)
    // Dependency satisfaction: do not mark functional when required deps are missing.
    let depsOk = true
    let depsReason: string | undefined
    if (["gdb", "linux", "ghidra"].includes(id)) {
      const venvPy = path.join(dh, "mcps", "mcp-python", "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python")
      if (!existsSync(venvPy)) { depsOk = false; depsReason = "python venv MCP ausente (mcp-python)" }
    }
    if (id === "web-dev" || id === "code-quality") {
      const nm = path.join(dh, "mcps", id, "node_modules")
      if (!existsSync(nm)) { depsOk = false; depsReason = `dependências node ausentes (${id}/node_modules)` }
    }
    srv._managed = { present, depsOk, bin: real ?? null, from: def?.from, sourceDir: def?.sourceDir, reason: depsReason }
    if (!present || !depsOk) {
      srv.disabled = true
      if (!srv._managed.reason) srv._managed.reason = !present ? "arquivos ausentes" : depsReason
    }
  }

  // include incomplete/unregistered report-only entries (not enabled) so doctor/UI can show gaps
  for (const d of discovered.servers) {
    if (servers[d.id]) continue
    if (d.type === "managed-http" && d.id === "opencode2api") continue
    servers[d.id] = {
      type: "local",
      command: d.command ?? ["bash", "-lc", `echo "MCP ${d.id} não registrado: ${d.reason ?? "incompleto"}" >&2; exit 127`],
      environment: d.env ?? { MAKAICODE_DATA_DIR: "{env:MAKAICODE_DATA_DIR}", MAKAICODE_CONFIG_DIR: "{env:MAKAICODE_CONFIG_DIR}" },
      codemode: true,
      protocol: "auto",
      pool: false,
      disabled: true,
      _managed: { present: false, reason: d.reason ?? "incomplete", from: d.from, sourceDir: d.sourceDir, incomplete: !!d.incomplete },
    }
  }

  const file = path.join(dh, "mcp", "managed.json")
  writeJson(file, { version: 3, generatedAt: new Date().toISOString(), platform: platformKey(), servers, report: discovered.report })
  mergeMcpIntoConfig(servers)
  ensureCliTheme()
}

/** Ensures the CLI theme is set once, so the TUI doesn't fall back to a transparent terminal-derived theme. */
function ensureCliTheme() {
  const file = path.join(configHome(), "cli.json")
  let current: Record<string, any> = {}
  if (existsSync(file)) {
    try {
      current = JSON.parse(readFileSync(file, "utf8"))
    } catch {
      return
    }
  }
  // Respect an explicit theme choice (including "system"); only fill the default when unset.
  if (current.theme && typeof current.theme === "object" && current.theme.name) return
  writeJson(file, { ...current, theme: { ...(current.theme ?? {}), name: "system" } })
}

/** Makes the managed MCP servers visible to OpenCode by merging them into the global config. */
function mergeMcpIntoConfig(servers: Record<string, any>) {
  // Prefer our own name; if the user still has only the legacy opencode.json, keep writing there so nothing is lost.
  const makai = path.join(configHome(), "makai.json")
  const legacy = path.join(configHome(), "opencode.json")
  const file = existsSync(makai) || !existsSync(legacy) ? makai : legacy
  const entries: Record<string, any> = {}
  for (const [id, srv] of Object.entries(servers)) {
    const { _managed, ...rest } = srv
    entries[id] = rest
  }
  let current: Record<string, any> = {}
  if (existsSync(file)) {
    try {
      current = JSON.parse(readFileSync(file, "utf8"))
    } catch {
      return
    }
  }
  const mcp = current.mcp && typeof current.mcp === "object" ? current.mcp : {}
  const currentServers = (mcp.servers && typeof mcp.servers === "object" ? mcp.servers : {}) as Record<string, any>
  // Preserve explicit user customizations per server; refresh managed command/env defaults when missing.
  const merged: Record<string, any> = { ...currentServers }
  const isManagedCommand = (cmd: unknown) => {
    const s = Array.isArray(cmd) ? cmd.join(" ") : String(cmd ?? "")
    return s.includes("MAKAICODE_DATA_DIR") || s.includes("MAKAICODE_MCP_PYTHON_ROOT") || s.includes("/mcps/") || s.includes("scripts/local/mcp-bin") || s.includes("mcp-bin/")
  }
  for (const [id, next] of Object.entries(entries)) {
    const prev = currentServers[id]
    if (!prev || typeof prev !== "object") { merged[id] = next; continue }
    const prevCmd = Array.isArray(prev.command) && prev.command.length ? prev.command : undefined
    const customCmd = prevCmd && !isManagedCommand(prevCmd)
    merged[id] = {
      ...next,
      ...prev,
      // keep custom user command; refresh previously managed commands to current registry shape
      command: customCmd ? prevCmd : (next.command ?? prevCmd),
      environment: customCmd ? (prev.environment ?? next.environment) : { ...(next.environment ?? {}), ...(prev.environment ?? {}) },
      // preserve explicit user enable/disable choice
      ...(prev.enabled !== undefined ? { enabled: prev.enabled } : {}),
      ...(prev.disabled !== undefined ? { disabled: prev.disabled } : {}),
    }
  }
  writeJson(file, { ...current, mcp: { ...mcp, servers: merged } })
}


function systemChecks(comp: ManifestComponent) {
  const base = Array.isArray(comp.bin) ? comp.bin : comp.bin ? [String(comp.bin)] : []
  if (process.platform === "win32") return base.map((b) => (b === "python3" ? "python" : b))
  return base
}

function verifyComponent(root: string, id: string, comp: ManifestComponent): { ok: boolean; detail: string } {
  const kind = comp.kind ?? id
  const dh = dataHome()
  try {
    if (!componentMatchesOs(comp)) return { ok: true, detail: `skipped (${platformKey()})` }
    if (kind === "system-deps") {
      const checks = systemChecks(comp)
      const missing = checks.filter((b) => !which(b))
      return missing.length ? { ok: false, detail: `missing: ${missing.join(",")}` } : { ok: true, detail: "ok" }
    }
    if (kind === "audio-tools") {
      const dh = dataHome()
      const missing = missingAudioArtifacts(dh)
      if (!missing.length) return { ok: true, detail: "ok" }
      const lock = path.join(dh, "state", "audio-bootstrap.lock")
      try {
        if (existsSync(lock)) {
          const pid = Number(readFileSync(lock, "utf8").trim())
          if (pid > 0) { try { process.kill(pid, 0); return { ok: true, detail: `instalação em andamento (pid ${pid})` } } catch {} }
        }
      } catch {}
      return { ok: false, detail: `missing: ${missing.map((f) => path.basename(f)).join(", ")}` }
    }
    if (kind === "user-deps") {
      const checks = (Array.isArray((comp as any).check_bins) ? (comp as any).check_bins : Array.isArray(comp.bin) ? comp.bin : []).map(String)
      const home = os.homedir()
      const extra = [path.join(home, ".local", "bin"), path.join(home, ".elan", "bin"), path.join(home, ".cargo", "bin")]
      const missing = checks.filter((b: string) => !which(b) && !extra.some((d: string) => existsSync(path.join(d, process.platform === "win32" ? `${b}.exe` : b))))
      return missing.length ? { ok: false, detail: `missing: ${missing.join(",")}` } : { ok: true, detail: "ok" }
    }
    if (kind === "managed-service" || id === "opencode2api") {
      const bin = process.platform === "win32" ? "opencode2api.exe" : "opencode2api"
      const p = path.join(dh, "bin", bin)
      return existsSync(p) ? { ok: true, detail: "ok" } : { ok: false, detail: `missing ${bin}` }
    }
    if (kind === "config-pack") {
      const cfg = configHome()
      const files = comp.files ?? []
      const missingFiles = files.filter((f) => {
        const target = f.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
        return !existsSync(path.join(cfg, target))
      })
      const dirs = comp.dirs ?? []
      const missingDirs = dirs.filter((d) => {
        const target = d.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
        return !existsSync(path.join(cfg, target))
      })
      const missing = [...missingFiles, ...missingDirs]
      return missing.length ? { ok: false, detail: `missing: ${missing.slice(0, 3).join(",")}` } : { ok: true, detail: "ok" }
    }
    if (kind === "script-pack") {
      return existsSync(path.join(dh, "scripts", "local")) ? { ok: true, detail: "ok" } : { ok: false, detail: "missing scripts/local" }
    }
    if (kind === "mcp-bundle") {
      const dir = path.join(dh, "mcps")
      return existsSync(dir) ? { ok: true, detail: "ok" } : { ok: false, detail: "missing mcps" }
    }
    if (comp.manifestUrl) {
      const target = comp.target ? (path.isAbsolute(comp.target) ? comp.target : path.join(dh, comp.target)) : path.join(dh, "components", id)
      return existsSync(target) ? { ok: true, detail: "ok" } : { ok: false, detail: `missing ${path.basename(target)}` }
    }
    if (comp.url) {
      const binSpec = pickPlatform(comp.bin) ?? pickPlatform(comp.bins)
      const wanted: string[] = Array.isArray(binSpec) ? binSpec : binSpec ? [binSpec] : []
      if (!wanted.length) return { ok: true, detail: "ok" }
      const missing = wanted.filter((b) => !existsSync(path.join(dh, "bin", path.basename(b))))
      return missing.length ? { ok: false, detail: `missing: ${missing.join(",")}` } : { ok: true, detail: "ok" }
    }
    if (kind === "agent-pack") {
      const cfg = configHome()
      const files = comp.files ?? []
      const missingFiles = files.filter((f) => {
        const target = f.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
        return !existsSync(path.join(cfg, target))
      })
      const dirs = comp.dirs ?? []
      const missingDirs = dirs.filter((d) => {
        const target = d.replace(/^opencode-defaults\//, "").replace(/^unrestricted\//, "")
        return !existsSync(path.join(cfg, target))
      })
      const missing = [...missingFiles, ...missingDirs]
      return missing.length ? { ok: false, detail: `missing: ${missing.slice(0, 3).join(",")}` } : { ok: true, detail: "ok" }
    }
    return { ok: true, detail: "ok" }
  } catch (e) {
    return { ok: false, detail: String(e instanceof Error ? e.message : e) }
  }
}


function prepareMcpPythonRuntime(opts?: BootstrapOpts, assetsRoot?: string) {
  const isWin = process.platform === "win32"
  const data = dataHome()
  const root = path.join(data, "mcps", "mcp-python")
  const setupCandidates = [
    assetsRoot ? path.join(assetsRoot, "scripts", isWin ? "mcp-python-setup.ps1" : "mcp-python-setup.sh") : undefined,
    path.join(root, "bin", isWin ? "mcp-python-setup.ps1" : "mcp-python-setup.sh"),
  ].filter((p): p is string => !!p)
  const setup = setupCandidates.find((p) => existsSync(p))
  const venvPy = path.join(root, "venv", isWin ? "Scripts" : "bin", isWin ? "python.exe" : "python")
  if (!setup) return
  // Keep installed copy in sync with the tracked fix so wrappers use it.
  try {
    const installed = path.join(root, "bin", isWin ? "mcp-python-setup.ps1" : "mcp-python-setup.sh")
    if (setup !== installed && existsSync(path.dirname(installed))) {
      const a = readFileSync(setup, "utf8")
      const b = existsSync(installed) ? readFileSync(installed, "utf8") : ""
      if (a !== b) {
        writeFileSync(installed, a)
        try { chmodSync(installed, 0o755) } catch {}
      }
    }
  } catch {}
  if (existsSync(venvPy)) {
    const r = spawnSync(venvPy, ["-c", "import sys; raise SystemExit(0 if sys.version_info[:2]==(3,10) else 1)"], { stdio: "ignore" })
    if (r.status === 0) return
  }
  const uv = process.env.MAKAICODE_UV && existsSync(process.env.MAKAICODE_UV)
    ? process.env.MAKAICODE_UV
    : (Bun.which("uv") ?? [path.join(os.homedir(), ".local", "bin", isWin ? "uv.exe" : "uv"), path.join(os.homedir(), ".cargo", "bin", isWin ? "uv.exe" : "uv"), path.join(os.homedir(), ".pyenv", "bin", isWin ? "uv.exe" : "uv")].find((c) => existsSync(c)))
  if (!uv) return
  try {
    const logDir = path.join(data, "log")
    mkdirSync(logDir, { recursive: true })
    const logFile = path.join(logDir, "mcp-python-bootstrap.log")
    const env = { ...process.env, MAKAICODE_DATA_DIR: data, MAKAICODE_MCP_PYTHON_ROOT: root, MAKAICODE_UV: uv, UV_PYTHON_INSTALL_DIR: process.env.UV_PYTHON_INSTALL_DIR ?? path.join(data, "python", "runtimes"), UV_CACHE_DIR: process.env.UV_CACHE_DIR ?? path.join(data, "python", "cache") }
    const child = isWin
      ? Bun.spawn(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", setup], { env, stdin: "ignore", stdout: "ignore", stderr: "ignore" })
      : Bun.spawn(["bash", "-lc", `exec >>"$1" 2>&1; echo "== $(date -Is) mcp-python setup start =="; bash "$2"`, "bash", logFile, setup], {
          env,
          stdin: "ignore",
          stdout: "ignore",
          stderr: "ignore",
        })
    try { child.unref() } catch {}
    emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: "mcp-python-runtime", status: "installing", message: `preparando CPython 3.10/venv em segundo plano (log: ${logFile})` })
  } catch {}
}

export type BootstrapResult = { ok: boolean; state: State; errors: Array<{ id: string; error: string }>; scanned: number; repaired: number }

function shouldRetrySystemInstall(prev: ComponentState | undefined, force?: boolean) {
  if (force) return true
  if (!prev) return true
  if (prev.ok) return false
  // retry broken/missing system deps at most once per 6h to avoid popup spam
  const t = Date.parse(prev.at || "")
  if (!Number.isFinite(t)) return true
  return Date.now() - t > 6 * 60 * 60 * 1000
}

function ensureUserBinsOnPath() {
  const home = os.homedir()
  const extra = [path.join(home, ".local", "bin"), path.join(home, ".elan", "bin"), path.join(home, ".cargo", "bin")]
  const cur = process.env.PATH ?? ""
  const parts = cur.split(path.delimiter).filter(Boolean)
  let changed = false
  for (const p of extra) {
    if (!parts.includes(p) && existsSync(p)) { parts.unshift(p); changed = true }
  }
  if (changed) process.env.PATH = parts.join(path.delimiter)
}

export async function bootstrapMakai(opts?: BootstrapOpts): Promise<BootstrapResult | undefined> {
  if (process.env.MAKAICODE_BOOTSTRAP_DISABLE === "1") return
  ensureUserBinsOnPath()
  const release = acquireLock()
  if (!release) {
    emit(opts, { type: "error", at: new Date().toISOString(), phase: "scan", message: "another bootstrap is running", percent: 100 })
    return
  }
  let fp: any
  try {
    const root = await resolveAssetsRoot()
    if (!root) return
    const manifestPath = path.join(root, "manifest.json")
    const manifest = readJson<Manifest>(manifestPath)
    if (!manifest) return
    try {
      const { createFingerprint, addFingerprintEvent, finishFingerprint } = await import("./fingerprint")
      const { detectSystem } = await import("./external-deps")
      const sys = detectSystem()
      fp = { rec: createFingerprint("bootstrap", { version: { makai: undefined, bootstrap: String(manifest.version) }, system: { os: sys.os, distro: sys.distro ?? sys.distroId, distroVersion: sys.distroVersion, arch: sys.arch, packageManager: sys.packageManager }, paths: { assetsRoot: root, dataHome: dataHome(), configHome: configHome() } }), api: { addFingerprintEvent, finishFingerprint } }
      fp.api.addFingerprintEvent(fp.rec, { phase: "start", status: "info", message: `bootstrap v${manifest.version}` })
    } catch {}

    // Abertura/first boot: Debootstrap chama o app de download para baixar tudo que deve ser baixado.
    // Depois, o próprio Debootstrap prepara/configura (scan/install/verify).
    try {
      const tp = getThirdPartyCatalog(root, manifest)
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "scan", component: "thirdparty", status: "installing", message: `distro=${tp.distro.distro} (${tp.distro.key})${tp.path ? ` catalog=${path.basename(tp.path)}` : " catalog=none"}` })
      const dl = runDownloadApp(manifestPath, tp.path, opts, root)
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: "download", status: dl.ok ? "ok" : "failed", message: dl.detail })
    } catch (e) {
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: "download", status: "failed", message: String(e instanceof Error ? e.message : e) })
    }

    // Catálogo remoto opcional (dependências/packs extras, NÃO MCPs). Só usa se MAKAICODE_PACKS_MANIFEST_URL estiver definido.
    const catalogUrl = process.env.MAKAICODE_PACKS_MANIFEST_URL
    if (catalogUrl) {
      try {
        const r = await fetch(catalogUrl, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "makai-bootstrap" } })
        if (r.ok) {
          const remote = await r.json() as any
          const comps = (remote?.components ?? {}) as Record<string, ManifestComponent>
          for (const [id, comp] of Object.entries(comps)) {
            if (!manifest.components) manifest.components = {}
            if (!manifest.components[id]) manifest.components[id] = comp
          }
        }
      } catch {}
    }

    const sf = stateFile()
    const prev = readJson<State>(sf)
    const state: State = {
      version: manifest.version,
      installedAt: prev?.installedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      components: { ...(prev?.components ?? {}) },
    }

    const entries = Object.entries(manifest.components ?? {}).filter(([id, c]) => c.enabled !== false && (!opts?.only || opts.only.includes(id)))
    const errors: Array<{ id: string; error: string }> = []
    const totalScan = entries.length
    const total = Math.max(1, totalScan * 2) // scan + install/verify
    let done = 0
    const pct = () => Math.min(99, Math.round((done / total) * 100))
    emit(opts, { type: "start", at: new Date().toISOString(), phase: "scan", total: totalScan, current: 0, percent: 0, message: `bootstrap v${manifest.version}` })

    // Phase 1: scan/verify existing components (always runs, no popups)
    const broken = new Set<string>()
    let i = 0
    for (const [id, comp] of entries) {
      i++
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "scan", component: id, status: "installing", current: i, total: totalScan, percent: pct(), message: "analisando" })
      const r = verifyComponent(root, id, comp)
      if (!r.ok) broken.add(id)
      else {
        // keep state fresh when verified ok
        state.components[id] = { ok: true, at: new Date().toISOString(), detail: r.detail, version: manifest.version, skipped: state.components[id]?.skipped }
      }
      done++
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "scan", component: id, status: r.ok ? "ok" : "failed", current: i, total: totalScan, percent: pct(), message: r.detail })
    }

    // Phase 2: install/repair missing or broken components
    i = 0
    let repaired = 0
    for (const [id, comp] of entries) {
      i++
      const kind = comp.kind ?? id
      const wasBroken = broken.has(id)
      const prevComp = prev?.components?.[id]
      const versionChanged = prev?.version !== manifest.version
      const neverOk = !prevComp?.ok
      const needs = opts?.force || wasBroken || versionChanged || neverOk
      if (!needs) {
        done++
        emit(opts, { type: "component", at: new Date().toISOString(), phase: "verify", component: id, status: "skipped", current: i, total: totalScan, percent: pct(), message: "ok" })
        continue
      }
      // avoid popup/network spam for optional deps: only retry periodically
      if ((kind === "system-deps" || kind === "user-deps") && wasBroken && !shouldRetrySystemInstall(prevComp, opts?.force)) {
        state.components[id] = { ok: false, at: prevComp?.at ?? new Date().toISOString(), detail: prevComp?.detail ?? "missing", version: manifest.version, skipped: true }
        done++
        emit(opts, { type: "component", at: new Date().toISOString(), phase: "verify", component: id, status: "skipped", current: i, total: totalScan, percent: pct(), message: "pendente (aguardando nova tentativa)" })
        continue
      }

      emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: id, status: "installing", current: i, total: totalScan, percent: pct(), message: wasBroken ? "reparando" : "instalando" })
      try {
        await installComponent(root, id, comp, state, opts, manifest)
        // verify after install
        const vr = verifyComponent(root, id, comp)
        if (vr.ok) {
          state.components[id] = { ok: true, at: new Date().toISOString(), detail: vr.detail, version: manifest.version }
          repaired++
          done++
          emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: id, status: "ok", current: i, total: totalScan, percent: pct(), message: "instalado" })
        } else {
          const msg = vr.detail || "verification failed"
          const required = comp.required !== false
          state.components[id] = { ok: false, at: new Date().toISOString(), detail: msg, version: manifest.version, skipped: !required }
          if (required) errors.push({ id, error: msg })
          done++
          emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: id, status: required ? "failed" : "skipped", current: i, total: totalScan, percent: pct(), message: required ? msg : `optional: ${msg}` })
        }
      } catch (err) {
        const msg = String(err instanceof Error ? err.message : err)
        const required = comp.required !== false
        state.components[id] = { ok: false, at: new Date().toISOString(), detail: msg, version: manifest.version, skipped: !required }
        if (required) errors.push({ id, error: msg })
        done++
        emit(opts, { type: "component", at: new Date().toISOString(), phase: "install", component: id, status: required ? "failed" : "skipped", current: i, total: totalScan, percent: pct(), message: required ? msg : `optional: ${msg}` })
      }
      try { writeJson(sf, state) } catch {}
    }

    // install embedded MCP payloads (assets/mcps/<id>/...), skipping an unchanged payload
    try {
      syncMcps(root, manifest.version)
      syncMakaiStorage(root, manifest.version)
      syncMakaiPython(root, manifest.version)
    } catch {}
    try { writeManagedMcpConfig(root) } catch {}
    try { prepareMcpPythonRuntime(opts, root) } catch {}
    try {
      const { resolveMcpPythonRuntime } = await import("./services/mcp-python-runtime")
      const py = resolveMcpPythonRuntime({ assetsRoot: root, persist: true })
      state.components["mcp-python-runtime"] = { ok: py.ok, at: py.checkedAt, detail: py.detail, version: manifest.version, skipped: !py.ok }
      if (!py.ok) emit(opts, { type: "component", at: py.checkedAt, phase: "verify", component: "mcp-python-runtime", status: "pending", message: py.detail })
    } catch {}
    // External deps (Categoria B): plan/validate only — no download/install here.
    try {
      const { planExternalDeps, validateExternalDeps } = await import("./external-deps")
      const plan = planExternalDeps({ assetsRoot: root, dataHome: dataHome() })
      const pending = plan.actions.filter((a) => a.action !== "skip")
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "scan", component: "external-deps", status: pending.length ? "pending" : "ok", message: pending.length ? `${pending.length} dependência(s) externa(s) pendente(s)/para validar` : "dependências externas validadas (manifesto local)" })
      // Persist validation snapshot (no download). File checks only during boot; full command checks via `bootstrap external --action validate`.
      try { await validateExternalDeps({ assetsRoot: root, dataHome: dataHome(), skipCommands: true }) } catch {}
      state.components["external-deps"] = { ok: pending.length === 0, at: new Date().toISOString(), detail: pending.length ? `pending:${pending.map((p) => p.dep.id).join(",")}` : "ok", version: manifest.version, skipped: pending.length > 0 }
    } catch (e) {
      state.components["external-deps"] = { ok: false, at: new Date().toISOString(), detail: e instanceof Error ? e.message : String(e), version: manifest.version, skipped: true }
    }

    // Release/distribution package selection (local index only; no network/download).
    try {
      const { planRelease } = await import("./release")
      const rel = await planRelease({ assetsRoot: root })
      const detail = rel.selected ? `${rel.selected.id}@${rel.selected.version}${rel.updateAvailable ? " update-available" : ""}` : (rel.errors[0] ?? "no-match")
      emit(opts, { type: "component", at: new Date().toISOString(), phase: "scan", component: "release-package", status: rel.ok ? "ok" : "failed", message: detail })
      state.components["release-package"] = { ok: rel.ok, at: new Date().toISOString(), detail, version: manifest.version, skipped: !rel.ok }
    } catch (e) {
      state.components["release-package"] = { ok: false, at: new Date().toISOString(), detail: e instanceof Error ? e.message : String(e), version: manifest.version, skipped: true }
    }
    state.updatedAt = new Date().toISOString()
    try { writeJson(sf, state) } catch {}
    emit(opts, { type: errors.length ? "error" : "done", at: new Date().toISOString(), phase: "verify", message: errors.length ? `${errors.length} component(s) failed` : (repaired ? `bootstrap pronto (${repaired} reparado(s))` : "bootstrap verificado"), total: totalScan, percent: 100 })
    try {
      if (fp?.rec && fp?.api) {
        fp.rec.components = { found: Object.entries(state.components).filter(([,v]: any) => v?.ok).map(([k]) => k), missing: Object.entries(state.components).filter(([,v]: any) => !v?.ok).map(([k]) => k) }
        fp.rec.operations = ["scan","verify", ...(repaired ? ["repair"] : [])]
        fp.api.addFingerprintEvent(fp.rec, { phase: "verify", status: errors.length ? "failed" : "ok", message: errors.length ? `${errors.length} component(s) failed` : "bootstrap verificado" })
        fp.api.finishFingerprint(fp.rec, errors.length === 0, errors.length ? "failed" : "ok")
      }
    } catch {}
    return { ok: errors.length === 0, state, errors, scanned: totalScan, repaired }
  } finally {
    release()
  }
}

export function readBootstrapState() {
  return readJson<State>(stateFile())
}
export function readBootstrapProgress() {
  return readJson<ProgressEvent>(progressFile())
}
export function getDataHome() { return dataHome() }
export function getConfigHome() { return configHome() }
