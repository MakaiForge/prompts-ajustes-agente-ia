import { createHash } from "node:crypto"
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fetchReleaseManifest, selectCompatibleArtifact, validateReleaseManifestFile, type ReleaseArtifact, type ReleaseManifest } from "./release-manifest"

export type UpdateState = {
  schemaVersion: 1
  updatedAt: string
  product: string
  channel: string
  version: string
  artifactId: string
  target: string
  backup?: string
  sha256: string
  source: string
}

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? process.env.MAKAI_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

function ensureDir(p: string) { mkdirSync(p, { recursive: true }); return p }

function writeJsonAtomic(file: string, value: unknown) {
  ensureDir(path.dirname(file))
  const tmp = file + ".tmp-" + process.pid + "-" + Math.random().toString(16).slice(2)
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n")
  renameSync(tmp, file)
}

function readJson<T>(file: string): T | undefined {
  try { return JSON.parse(readFileSync(file, "utf8")) as T } catch { return undefined }
}

function withUpdateLock<T>(fn: () => Promise<T>): Promise<T> {
  const lock = path.join(updateCacheDir(), "update.lock")
  ensureDir(path.dirname(lock))
  if (existsSync(lock)) {
    try {
      const age = Date.now() - statSync(lock).mtimeMs
      if (age < 10 * 60 * 1000) throw new Error(`update lock ativo (${lock}); aguarde ou remova se estiver stale`)
    } catch (e) {
      if (String(e).includes("update lock ativo")) throw e
    }
    try { rmSync(lock, { force: true }) } catch {}
  }
  writeFileSync(lock, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + "\n")
  return fn().finally(() => { try { rmSync(lock, { force: true }) } catch {} })
}

export function updateStateFile() { return path.join(dataHome(), "state", "update-state.json") }
export function updateConfigFile() { return path.join(dataHome(), "state", "update-config.json") }
export function updateCacheDir() { return ensureDir(path.join(dataHome(), "updates")) }

export function readUpdateState() { return readJson<UpdateState>(updateStateFile()) }

export type UpdateConfig = {
  schemaVersion: 1
  manifestUrl?: string
  target?: string
  channel?: "stable" | "beta" | "dev"
  autoSync?: "manual" | "startup"
}

const DEFAULT_PROMPTS_MANIFEST_URL = "https://raw.githubusercontent.com/MakaiForge/prompts-ajustes-agente-ia/main/manifests/prompts-pack.json"

export function readUpdateConfig() {
  const file = updateConfigFile()
  const cfg = readJson<UpdateConfig>(file) ?? { schemaVersion: 1 as const }
  return {
    configFile: file,
    config: {
      schemaVersion: 1 as const,
      manifestUrl: process.env.MAKAI_UPDATE_MANIFEST_URL ?? cfg.manifestUrl ?? DEFAULT_PROMPTS_MANIFEST_URL,
      target: process.env.MAKAI_UPDATE_TARGET ?? cfg.target ?? path.join(dataHome(), "packs", "prompts-ajustes-agente-ia"),
      channel: (process.env.MAKAI_UPDATE_CHANNEL as UpdateConfig["channel"]) ?? cfg.channel,
      autoSync: (process.env.MAKAI_UPDATE_AUTOSYNC as UpdateConfig["autoSync"]) ?? cfg.autoSync ?? "manual",
    } satisfies UpdateConfig,
  }
}

export function writeUpdateConfig(next: Partial<UpdateConfig>) {
  const cur = readUpdateConfig().config
  const merged: UpdateConfig = { ...cur, ...next, schemaVersion: 1 }
  writeJsonAtomic(updateConfigFile(), merged)
  return merged
}

function fileFromUrl(url: string) {
  if (url.startsWith("file://")) return decodeURIComponent(url.slice("file://".length))
  return undefined
}

export async function loadManifest(source: string, timeoutMs = 15000) {
  const local = fileFromUrl(source)
  if (local || (!/^https?:\/\//.test(source) && existsSync(source))) {
    const file = local ?? source
    const v = validateReleaseManifestFile(file)
    if (!v.ok || !v.manifest) throw new Error(`invalid manifest ${file}: ${v.errors.join("; ")}`)
    return { manifest: v.manifest, source: file }
  }
  if (/^https?:\/\//.test(source)) {
    const v = await fetchReleaseManifest(source, timeoutMs)
    if (!v.ok || !v.manifest) throw new Error(`invalid manifest ${source}: ${v.errors.join("; ")}`)
    return { manifest: v.manifest, source }
  }
  throw new Error(`invalid manifest source: ${source}`)
}

async function sha256File(file: string) {
  const h = createHash("sha256")
  const buf = readFileSync(file)
  h.update(buf)
  return h.digest("hex")
}

export type DownloadProgress = { phase: "download"; url: string; bytes: number; total?: number; resumed?: boolean }

async function downloadToFile(url: string, dest: string, timeoutMs = 120000, onProgress?: (p: DownloadProgress) => void) {
  const local = fileFromUrl(url)
  if (local || (!/^https?:\/\//.test(url) && existsSync(url))) {
    const src = local ?? url
    copyFileSync(src, dest)
    const bytes = statSync(dest).size
    onProgress?.({ phase: "download", url, bytes, total: bytes })
    return { bytes, source: src }
  }
  if (!/^https?:\/\//.test(url)) throw new Error(`unsupported source: ${url}`)

  let offset = 0
  if (existsSync(dest)) {
    try { offset = statSync(dest).size } catch { offset = 0 }
  }
  const headers: Record<string, string> = { "user-agent": "makai-update-center" }
  if (offset > 0) headers["range"] = `bytes=${offset}-`
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "follow", headers })
  if (res.status === 416 && offset > 0) {
    // already complete
    const bytes = statSync(dest).size
    onProgress?.({ phase: "download", url, bytes, total: bytes, resumed: true })
    return { bytes, source: url }
  }
  if (res.ok && res.body) {
    const resumed = res.status === 206 && offset > 0
    const mode = resumed ? "append" : "replace"
    if (!resumed) offset = 0
    const totalHeader = res.headers.get("content-length")
    const total = totalHeader ? offset + Number(totalHeader) : undefined
    const ab = await res.arrayBuffer()
    const buf = Buffer.from(ab)
    if (mode === "append") {
      const { appendFileSync } = await import("node:fs")
      appendFileSync(dest, buf)
    } else {
      writeFileSync(dest, buf)
    }
    const bytes = statSync(dest).size
    onProgress?.({ phase: "download", url, bytes, total, resumed })
    return { bytes, source: url }
  }
  // Private GitHub repo fallback: use gh auth if available (no token printed).
  const gh = (Bun.which("gh") ?? (existsSync("/usr/bin/gh") ? "/usr/bin/gh" : undefined))
  const m = url.match(/^https:\/\/(?:(?:codeload|api)\.)?github\.com\/(?:repos\/)?([^/]+)\/([^/]+)\/(?:zipball|tarball|zip|archive\/refs\/heads)\/([^/]+?)(?:\.zip|\.tar\.gz)?$/)
  if (gh && m) {
    const [, owner, repo, ref] = m
    const r = spawnSync(gh, ["api", `repos/${owner}/${repo}/zipball/${ref}`], { encoding: "buffer", timeout: timeoutMs, maxBuffer: 128 * 1024 * 1024 })
    if (r.status === 0 && r.stdout && (r.stdout as Buffer).length > 0) {
      writeFileSync(dest, r.stdout as Buffer)
      const bytes = (r.stdout as Buffer).length
      onProgress?.({ phase: "download", url, bytes, total: bytes })
      return { bytes, source: `gh:${owner}/${repo}@${ref}` }
    }
  }
  throw new Error(`download failed: HTTP ${res.status} ${url}`)
}

function verifyArtifact(file: string, artifact: ReleaseArtifact) {
  const size = statSync(file).size
  if (artifact.size > 0 && size !== artifact.size) throw new Error(`size mismatch: expected ${artifact.size} got ${size}`)
  return sha256File(file).then((sha256) => {
    if (sha256.toLowerCase() !== artifact.sha256.toLowerCase()) throw new Error(`sha256 mismatch: expected ${artifact.sha256} got ${sha256}`)
    return { sha256, size }
  })
}

export async function downloadArtifact(input: {
  manifest: ReleaseManifest
  os: ReleaseArtifact["os"]
  arch: ReleaseArtifact["arch"]
  artifactId?: string
  cacheDir?: string
  timeoutMs?: number
}) {
  return withUpdateLock(async () => {
    const artifact = input.artifactId
      ? input.manifest.artifacts.find((a) => a.id === input.artifactId) ?? null
      : selectCompatibleArtifact(input.manifest, input.os, input.arch)
    if (!artifact) throw new Error("no compatible artifact")
    const dir = ensureDir(input.cacheDir ?? path.join(updateCacheDir(), "downloads"))
    const name = `${artifact.id}-${artifact.sha256.slice(0, 12)}.${artifact.format ?? "bin"}`
    const dest = path.join(dir, name)
    const tmp = dest + ".part"
    // keep .part for resume when possible; remove only on size mismatch? we verify after
    const dl = await downloadToFile(artifact.url, tmp, input.timeoutMs ?? 120000)
    let v
    try {
      v = await verifyArtifact(tmp, artifact)
    } catch (e) {
      try { rmSync(tmp, { force: true }) } catch {}
      throw e
    }
    renameSync(tmp, dest)
    return { artifact, file: dest, ...v, downloadedFrom: dl.source }
  })
}

function extractArchive(archive: string, format: string | undefined, outDir: string) {
  ensureDir(outDir)
  if (format === "zip" || archive.endsWith(".zip")) {
    const r = spawnSync("unzip", ["-q", archive, "-d", outDir], { encoding: "utf8" })
    if (r.status !== 0) throw new Error(`unzip failed: ${(r.stderr || r.stdout || "").trim()}`)
    return
  }
  if (format === "tar.gz" || archive.endsWith(".tar.gz") || archive.endsWith(".tgz")) {
    const r = spawnSync("tar", ["-xzf", archive, "-C", outDir], { encoding: "utf8" })
    if (r.status !== 0) throw new Error(`tar extract failed: ${(r.stderr || r.stdout || "").trim()}`)
    return
  }
  if (format === "raw" || !format) {
    copyFileSync(archive, path.join(outDir, path.basename(archive)))
    return
  }
  throw new Error(`unsupported format: ${format}`)
}

function detectStripRoot(dir: string) {
  const entries = readdir(dir)
  if (entries.length === 1) {
    const only = path.join(dir, entries[0]!)
    try { if (statSync(only).isDirectory()) return only } catch {}
  }
  return dir
}

function readdir(dir: string) {
  return readdirSync(dir) as string[]
}

function atomicReplaceDir(srcDir: string, target: string, backupRoot: string) {
  ensureDir(path.dirname(target))
  ensureDir(backupRoot)
  const backup = path.join(backupRoot, path.basename(target) + "-" + Date.now())
  const had = existsSync(target)
  if (had) renameSync(target, backup)
  try {
    renameSync(srcDir, target)
  } catch {
    // cross-device fallback
    ensureDir(target)
    cpSync(srcDir, target, { recursive: true })
    rmSync(srcDir, { recursive: true, force: true })
  }
  return { backup: had ? backup : undefined }
}

const ALLOWED_PACK_ROOTS = new Set(["agents","commands","skills","knowledge","prompts","docs","AGENTS.md","CONFIG-MAP.md","mcp-index.json","INDEX.md","README.md","scripts","manifests"])

function copySelected(srcRoot: string, targetRoot: string, backupRoot: string) {
  ensureDir(targetRoot); ensureDir(backupRoot)
  const stamp = String(Date.now())
  const copied: string[] = []
  for (const name of readdir(srcRoot)) {
    if (!ALLOWED_PACK_ROOTS.has(name)) continue
    const src = path.join(srcRoot, name)
    const dst = path.join(targetRoot, name)
    const backup = path.join(backupRoot, `${name}-${stamp}`)
    if (existsSync(dst)) cpSync(dst, backup, { recursive: true })
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true })
    cpSync(src, dst, { recursive: true })
    copied.push(name)
  }
  return { copied, backupDir: backupRoot, stamp }
}

export async function applyPromptPack(input: {
  manifest: ReleaseManifest
  source: string
  os: ReleaseArtifact["os"]
  arch: ReleaseArtifact["arch"]
  artifactId?: string
  configTarget?: string
  confirm: boolean
  timeoutMs?: number
}) {
  if (!input.confirm) return { ok: false as const, message: "confirmação obrigatória: passe --confirm" }
  const artifact = input.artifactId
    ? input.manifest.artifacts.find((a) => a.id === input.artifactId) ?? null
    : selectCompatibleArtifact(input.manifest, input.os, input.arch)
  if (!artifact) return { ok: false as const, message: "no compatible artifact" }
  const cache = updateCacheDir()
  const tmpRoot = mkdtempSync(path.join(ensureDir(path.join(cache, "staging")), "pack-"))
  const archive = path.join(tmpRoot, `artifact.${artifact.format ?? "bin"}`)
  const dl = await downloadToFile(artifact.url, archive, input.timeoutMs ?? 120000)
  const verified = await verifyArtifact(archive, artifact)
  const extractDir = path.join(tmpRoot, "extract")
  extractArchive(archive, artifact.format, extractDir)
  const payload = detectStripRoot(extractDir)
  const target = input.configTarget ?? path.join(os.homedir(), ".config", "makai")
  const backupRoot = ensureDir(path.join(cache, "backups", "config"))
  const r = copySelected(payload, target, backupRoot)
  try { rmSync(tmpRoot, { recursive: true, force: true }) } catch {}
  const state: UpdateState = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    product: input.manifest.product,
    channel: input.manifest.channel,
    version: input.manifest.version,
    artifactId: artifact.id,
    target,
    backup: r.backupDir,
    sha256: verified.sha256,
    source: input.source,
  }
  writeJsonAtomic(updateStateFile(), state)
  return { ok: true as const, state, artifact, verified, downloadedFrom: dl.source, applied: r.copied }
}

export async function applyUpdate(input: {
  manifest: ReleaseManifest
  source: string
  os: ReleaseArtifact["os"]
  arch: ReleaseArtifact["arch"]
  artifactId?: string
  target: string
  confirm: boolean
  stripComponents?: number
  timeoutMs?: number
}) {
  if (!input.confirm) return { ok: false as const, message: "confirmação obrigatória: passe --confirm" }
  const artifact = input.artifactId
    ? input.manifest.artifacts.find((a) => a.id === input.artifactId) ?? null
    : selectCompatibleArtifact(input.manifest, input.os, input.arch)
  if (!artifact) return { ok: false as const, message: "no compatible artifact" }

  const cache = updateCacheDir()
  const staging = ensureDir(path.join(cache, "staging"))
  const backups = ensureDir(path.join(cache, "backups"))
  const tmpRoot = mkdtempSync(path.join(staging, "apply-"))
  const archive = path.join(tmpRoot, `artifact.${artifact.format ?? "bin"}`)

  const dl = await downloadToFile(artifact.url, archive, input.timeoutMs ?? 120000)
  const verified = await verifyArtifact(archive, artifact)

  const extractDir = path.join(tmpRoot, "extract")
  extractArchive(archive, artifact.format, extractDir)
  let payload = extractDir
  if ((input.stripComponents ?? (artifact.format === "zip" ? 1 : 0)) > 0) payload = detectStripRoot(extractDir)

  // validate payload has content
  const items = readdir(payload)
  if (items.length === 0) throw new Error("extracted payload is empty")

  const replaced = atomicReplaceDir(payload, input.target, backups)
  // cleanup staging temp
  try { rmSync(tmpRoot, { recursive: true, force: true }) } catch {}

  const state: UpdateState = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    product: input.manifest.product,
    channel: input.manifest.channel,
    version: input.manifest.version,
    artifactId: artifact.id,
    target: input.target,
    backup: replaced.backup,
    sha256: verified.sha256,
    source: input.source,
  }
  writeJsonAtomic(updateStateFile(), state)
  return { ok: true as const, message: "applied", state, artifact, verified, downloadedFrom: dl.source }
}

export function rollbackUpdate(confirm: boolean) {
  if (!confirm) return { ok: false as const, message: "confirmação obrigatória: passe --confirm" }
  const state = readUpdateState()
  if (!state?.backup || !existsSync(state.backup)) return { ok: false as const, message: "no backup available" }
  if (!existsSync(state.target)) return { ok: false as const, message: "target missing" }
  const failed = state.target + ".failed-" + Date.now()
  renameSync(state.target, failed)
  renameSync(state.backup, state.target)
  const next: UpdateState = { ...state, updatedAt: new Date().toISOString(), backup: failed }
  writeJsonAtomic(updateStateFile(), next)
  return { ok: true as const, message: "rolled back", state: next }
}
