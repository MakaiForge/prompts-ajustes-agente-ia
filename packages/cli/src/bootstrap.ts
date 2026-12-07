import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

type ManifestComponent = {
  enabled?: boolean
  kind?: string
  required?: boolean
  files?: string[]
  dirs?: string[]
  platforms?: Record<string, string>
  url?: string | Record<string, string>
  sha256?: string | Record<string, string>
  archive?: "tar.gz" | "zip" | "raw"
  extractTo?: string
  bin?: string | string[] | Record<string, string | string[]>
  bins?: string[] | Record<string, string[]>
  license?: string
  description?: string
}

type Manifest = {
  version: number
  components?: Record<string, ManifestComponent>
  mcp_catalog?: string
  inventory?: string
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
  component?: string
  status?: "pending" | "installing" | "ok" | "failed" | "skipped"
  message?: string
  current?: number
  total?: number
}

type BootstrapOpts = {
  onProgress?: (e: ProgressEvent) => void
  force?: boolean
  only?: string[]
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

function emit(opts: BootstrapOpts | undefined, e: ProgressEvent) {
  try { writeJson(progressFile(), e) } catch {}
  try { opts?.onProgress?.(e) } catch {}
  const pct = e.total && e.total > 0 && e.current ? Math.round((e.current / e.total) * 100) : e.type === "done" ? 100 : undefined
  const prefix = pct !== undefined ? `[${e.current ?? e.total ?? 0}/${e.total ?? 0} ${pct}%] ` : ""
  const status = e.status === "installing" ? "instalando" : e.status === "ok" ? "ok" : e.status === "failed" ? "falhou" : e.status === "skipped" ? "pulado" : e.type === "start" ? "iniciando" : e.type === "done" ? "concluído" : e.type === "error" ? "erro" : (e.status ?? e.type)
  const msg = e.component
    ? `[makai] ${prefix}${status}: ${e.component}${e.message ? ` - ${e.message}` : ""}`
    : `[makai] ${prefix}${status}${e.message ? `: ${e.message}` : ""}`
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
    if (existsSync(marker) && existsSync(manifest)) { embedded = dir; return dir }
    mkdirSync(dir, { recursive: true })
    const archive = path.join(os.tmpdir(), `makai-bootstrap-${process.pid}-${Date.now()}.tar.gz`)
    process.stderr.write("[makai] [0/0 0%] extraindo arquivos embutidos (primeiro boot)...\n")
    writeFileSync(archive, bytes)
    const r = spawnSync("tar", ["-xzf", archive, "-C", dir], { stdio: "ignore" })
    try { rmSync(archive, { force: true }) } catch {}
    if (r.status === 0 && existsSync(manifest)) {
      try { writeFileSync(marker, "ok") } catch {}
      embedded = dir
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

const PRESERVE_BASENAMES = new Set(["opencode.jsonc", "opencode.json", "config.json"])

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
    // Never overwrite the user's live opencode.jsonc with the template: it holds their providers, MCPs and settings.
    if (path.basename(target) === "opencode.jsonc" && existsSync(dst)) continue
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

function installManagedBinaries(root: string, comp: ManifestComponent, id: string, state: State) {
  const rel = comp.platforms?.[platformKey()]
  if (!rel) return
  const src = path.join(root, rel)
  if (!existsSync(src)) return
  const dst = path.join(dataHome(), "bin", path.basename(rel))
  copyFile(src, dst)
  try { if (process.platform !== "win32") chmodSync(dst, 0o755) } catch {}
  state.components[id] = { ok: true, at: new Date().toISOString(), detail: dst, version: state.version }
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

async function sha256File(file: string) {
  const hasher = new Bun.CryptoHasher("sha256")
  const fd = Bun.file(file)
  hasher.update(new Uint8Array(await fd.arrayBuffer()))
  return hasher.digest("hex")
}

async function installDownloadComponent(_root: string, id: string, comp: ManifestComponent, state: State, opts?: BootstrapOpts) {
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

async function installComponent(root: string, id: string, comp: ManifestComponent, state: State, opts?: BootstrapOpts) {
  if (comp.enabled === false) {
    state.components[id] = { ok: true, at: new Date().toISOString(), skipped: true, detail: "disabled", version: state.version }
    return
  }
  if (comp.url) { await installDownloadComponent(root, id, comp, state, opts); return }
  const kind = comp.kind ?? id
  if (kind === "managed-service" || id === "opencode2api") { installManagedBinaries(root, comp, id, state); return }
  if (kind === "script-pack") {
    installScriptPack(root, comp)
    state.components[id] = { ok: true, at: new Date().toISOString(), version: state.version }
    return
  }
  installConfigPack(root, comp, configHome())
  state.components[id] = { ok: true, at: new Date().toISOString(), version: state.version }
}

function writeManagedMcpConfig() {
  const dh = dataHome()
  const ch = configHome()
  const servers: Record<string, any> = {}
  const isWin = process.platform === "win32"

  const addLocal = (id: string, cmd: string[], env: Record<string, string> = {}, extra: Record<string, any> = {}) => {
    servers[id] = { type: "local", command: cmd, environment: env, codemode: true, protocol: "auto", pool: true, ...extra }
  }

  // script-based MCPs we ship
  const scriptMcp = (id: string, script: string, env: Record<string, string> = {}) => {
    const p1 = path.join(dh, "scripts", "local", "mcp-bin", script)
    const p2 = path.join(dh, "mcp-bin", script)
    const p = existsSync(p1) ? p1 : existsSync(p2) ? p2 : p1
    if (isWin) addLocal(id, ["bash", p], env)
    else addLocal(id, ["bash", p], env)
  }
  scriptMcp("aleph", "aleph-mcp.sh", { MAKAICODE_DATA_DIR: dh, MAKAICODE_CONFIG_DIR: ch })
  scriptMcp("gsd", "gsd-mcp.sh", { MAKAICODE_DATA_DIR: dh, MAKAICODE_CONFIG_DIR: ch })
  scriptMcp("gf-tools", "gf-mcp.sh", { MAKAICODE_DATA_DIR: dh, MAKAICODE_CONFIG_DIR: ch, MAKAICODE_TOOLS_DIR: dh })

  // conventional portable paths for other managed MCPs
  const managedBins: Array<[string, string, Record<string, string>, string?]> = [
    ["fork-tools", "fork-mcp", { MAKAICODE_FORK_ROOT: path.join(dh, "mcps", "fork-tools") }],
    ["makaicode-tools", "makaicode-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["electron-tools", "electron-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["system-tools", "system-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["traducao", "traducao-mcp", { MAKAICODE_TRADUCAO_ROOT: path.join(dh, "mcps", "traducao") }],
    ["web-tools", "web-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["computer", "computer-mcp", { OPENBOT_COMPUTER_DIR: path.join(dh, "mcps", "computer", "agent-computer") }],
    ["rea", "rea-mcp", { MAKAICODE_REA_ROOT: path.join(dh, "mcps", "rea-mcp"), MAKAICODE_TOOLS_DIR: dh }],
    ["gdb", "gdb-mcp", { MAKAICODE_MCP_PYTHON_ROOT: path.join(dh, "mcps", "mcp-python") }, "mcp-python"],
    ["linux", "linux-mcp", { MAKAICODE_MCP_PYTHON_ROOT: path.join(dh, "mcps", "mcp-python") }, "mcp-python"],
    ["ghidra", "ghidra-mcp", { MAKAICODE_MCP_PYTHON_ROOT: path.join(dh, "mcps", "mcp-python") }, "mcp-python"],
    ["makai-forger-system", "forge-system-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["makai-forger-proton", "forge-proton-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["makai-forger-download", "forge-download-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["forge-tools", "forge-mcp", { MAKAICODE_DATA_DIR: dh }],
    ["wine-tools", "wine-mcp", { MAKAICODE_DATA_DIR: dh }],
  ]
  for (const [id, bin, env, dirOverride] of managedBins) {
    if (servers[id]) continue
    const exe = isWin ? `${bin}.exe` : bin
    const p = path.join(dh, "mcps", dirOverride ?? id, "bin", exe)
    const cmd = isWin ? [p] : ["bash", p]
    addLocal(id, cmd, { MAKAICODE_DATA_DIR: dh, MAKAICODE_CONFIG_DIR: ch, ...env })
  }

  // attach availability metadata; only unavailable servers stay disabled
  for (const srv of Object.values(servers) as any[]) {
    if (srv.type !== "local") {
      srv._managed = { present: true, kind: "remote" }
      continue
    }
    const cmd = Array.isArray(srv.command) ? srv.command : []
    const bin = cmd.find((c: string) => c.includes("/") || c.includes("\\"))
    const present = bin ? existsSync(bin) : false
    srv._managed = { present, bin: bin ?? null }
    if (!present) srv.disabled = true
  }

  const file = path.join(dh, "mcp", "managed.json")
  writeJson(file, { version: 2, generatedAt: new Date().toISOString(), platform: platformKey(), servers })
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
  if (current.theme && typeof current.theme === "object" && current.theme.name && current.theme.name !== "system") return
  writeJson(file, { ...current, theme: { ...(current.theme ?? {}), name: "mytheme" } })
}

/** Makes the managed MCP servers visible to OpenCode by merging them into the global config. */
function mergeMcpIntoConfig(servers: Record<string, any>) {
  const file = path.join(configHome(), "opencode.json")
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
  const currentServers = mcp.servers && typeof mcp.servers === "object" ? mcp.servers : {}
  writeJson(file, { ...current, mcp: { ...mcp, servers: { ...currentServers, ...entries } } })
}

export type BootstrapResult = { ok: boolean; state: State; errors: Array<{ id: string; error: string }> }

export async function bootstrapMakai(opts?: BootstrapOpts): Promise<BootstrapResult | undefined> {
  if (process.env.MAKAICODE_BOOTSTRAP_DISABLE === "1") return
  const release = acquireLock()
  if (!release) {
    emit(opts, { type: "error", at: new Date().toISOString(), message: "another bootstrap is running" })
    return
  }
  try {
    const root = await resolveAssetsRoot()
    if (!root) return
    const manifest = readJson<Manifest>(path.join(root, "manifest.json"))
    if (!manifest) return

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
    emit(opts, { type: "start", at: new Date().toISOString(), total: entries.length, message: `bootstrap v${manifest.version}` })

    let i = 0
    for (const [id, comp] of entries) {
      i++
      const already = prev?.version === manifest.version && state.components[id]?.ok && !opts?.force
      if (already) {
        emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "skipped", current: i, total: entries.length, message: "already installed" })
        continue
      }
      emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "installing", current: i, total: entries.length })
      try {
        await installComponent(root, id, comp, state, opts)
        emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: "ok", current: i, total: entries.length })
      } catch (err) {
        const msg = String(err instanceof Error ? err.message : err)
        const required = comp.required !== false
        state.components[id] = { ok: false, at: new Date().toISOString(), detail: msg, version: state.version, skipped: !required }
        if (required) errors.push({ id, error: msg })
        emit(opts, { type: "component", at: new Date().toISOString(), component: id, status: required ? "failed" : "skipped", current: i, total: entries.length, message: required ? msg : `optional: ${msg}` })
      }
      try { writeJson(sf, state) } catch {}
    }

    // install embedded MCP payloads (assets/mcps/<id>/...)
    try {
      const mcps = path.join(root, "mcps")
      if (existsSync(mcps)) {
        copyDir(mcps, path.join(dataHome(), "mcps"))
        chmodScripts(path.join(dataHome(), "mcps"))
      }
    } catch {}
    try { writeManagedMcpConfig() } catch {}
    state.updatedAt = new Date().toISOString()
    try { writeJson(sf, state) } catch {}
    emit(opts, { type: errors.length ? "error" : "done", at: new Date().toISOString(), message: errors.length ? `${errors.length} component(s) failed` : "bootstrap complete", total: entries.length })
    return { ok: errors.length === 0, state, errors }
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
