import { createHash } from "node:crypto"
import { createReadStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { detectSystem } from "./detect"
import { loadExternalManifest, resolveManifestPath, validateManifest } from "./manifest"
import { acquireExternalLock, markInstallationValid, readExternalState, upsertDepState, writeValidation } from "./state"
import type { DepState, ExternalDependency } from "./types"

export type BootstrapEvent = {
  runId: string
  ts: string
  phase: string
  id: string
  name: string
  status: "pending" | "running" | "ok" | "failed" | "skipped" | "waiting"
  progress?: { current?: number; total?: number; bytesDone?: number; bytesTotal?: number; speedBps?: number; etaSec?: number | null }
  message?: string
  error?: { code: string; message: string; detail?: string }
  retryable?: boolean
}

export type ExternalDepsOptions = {
  assetsRoot: string
  dataHome: string
  onEvent?: (e: BootstrapEvent) => void
  dryRun?: boolean
}

function now() { return new Date().toISOString() }
function rid() { return `boot-${Date.now()}-${Math.random().toString(16).slice(2)}` }
function emit(opts: ExternalDepsOptions, runId: string, e: Omit<BootstrapEvent, "runId" | "ts">) {
  opts.onEvent?.({ runId, ts: now(), ...e })
}

function sha256File(file: string) {
  return new Promise<string>((resolve, reject) => {
    const h = createHash("sha256")
    const s = createReadStream(file)
    s.on("data", (c) => h.update(c))
    s.on("error", reject)
    s.on("end", () => resolve(h.digest("hex")))
  })
}

function safeJoin(base: string, rel: string) {
  const out = path.resolve(base, rel)
  const b = path.resolve(base)
  if (!out.startsWith(b + path.sep) && out !== b) throw new Error(`path traversal bloqueado: ${rel}`)
  return out
}

async function downloadFile(url: string, dest: string, expectedSha?: string, onProgress?: (done: number, total?: number) => void, localBase?: string) {
  if (!url || url.includes("RELEASE_URL_REQUIRED") || url.startsWith("PENDING_")) throw new Error(`URL de release não preenchida/publicada: ${url}`)
  mkdirSync(path.dirname(dest), { recursive: true })
  // local/offline artifact (package-local or absolute path) — verified by sha256 below
  if (url.startsWith("file://") || url.startsWith("/") || (localBase && !/^https?:\/\//i.test(url))) {
    const candidates = url.startsWith("file://")
      ? [url.slice(7)]
      : url.startsWith("/")
        ? [url]
        : [path.resolve(localBase ?? "", url), path.resolve(localBase ?? "", "external-deps", url), path.resolve(localBase ?? "", "..", url)]
    const src = candidates.find((p) => existsSync(p))
    if (!src) throw new Error(`artefato local não encontrado: ${url} (procurado em ${candidates.join(", ")})`)
    copyFileSafe(src, dest)
    const st = statSync(dest)
    onProgress?.(st.size, st.size)
    if (expectedSha) {
      const got = await sha256File(dest)
      if (got.toLowerCase() !== expectedSha.toLowerCase()) { rmSync(dest, { force: true }); throw new Error(`sha256 inválido para ${url}: esperado ${expectedSha} obtido ${got}`) }
    }
    return { cached: false, local: true }
  }
  if (!/^https:\/\//i.test(url)) throw new Error(`URL não permitida (somente https ou caminho local): ${url}`)
  const part = dest + ".part"
  let start = 0
  if (existsSync(part)) {
    try { start = statSync(part).size } catch { start = 0 }
  } else if (existsSync(dest)) {
    if (expectedSha) {
      const got = await sha256File(dest)
      if (got.toLowerCase() === expectedSha.toLowerCase()) { onProgress?.(statSync(dest).size, statSync(dest).size); return { cached: true } }
    }
    start = 0
  }
  const headers: Record<string, string> = {}
  if (start > 0) headers.Range = `bytes=${start}-`
  const res = await fetch(url, { headers })
  if (!res.ok && !(start > 0 && res.status === 416)) throw new Error(`download falhou (${res.status}) ${url}`)
  const totalHdr = res.headers.get("content-length")
  const total = totalHdr ? Number(totalHdr) + (res.status === 206 ? start : 0) : undefined
  const mode = start > 0 && res.status === 206 ? "append" : "write"
  if (mode === "write") { try { rmSync(part, { force: true }) } catch {}; start = 0 }
  const fd = await import("node:fs/promises").then((fs) => fs.open(part, mode === "append" ? "a" : "w"))
  let done = start
  try {
    const body = res.body
    if (!body) throw new Error("resposta sem body")
    for await (const chunk of body as any) {
      const buf = Buffer.from(chunk)
      await fd.write(buf)
      done += buf.length
      onProgress?.(done, total)
    }
  } finally {
    await fd.close()
  }
  if (expectedSha) {
    const got = await sha256File(part)
    if (got.toLowerCase() !== expectedSha.toLowerCase()) {
      rmSync(part, { force: true })
      throw new Error(`sha256 inválido para ${url}: esperado ${expectedSha} obtido ${got}`)
    }
  }
  renameSync(part, dest)
  return { cached: false }
}

function verifyZipSafe(file: string) {
  const r = spawnSync("unzip", ["-Z1", file], { encoding: "utf8" })
  if (r.status !== 0) throw new Error(`não foi possível inspecionar zip: ${r.stderr || r.stdout}`)
  for (const line of r.stdout.split(/\r?\n/).filter(Boolean)) {
    if (line.startsWith("/") || line.match(/^[A-Za-z]:/)) throw new Error(`zip inseguro (path absoluto): ${line}`)
    if (line.split("/").includes("..")) throw new Error(`zip inseguro (path traversal): ${line}`)
  }
  // best-effort symlink detection via zipinfo when available
  const info = spawnSync("zipinfo", ["-l", file], { encoding: "utf8" })
  if (info.status === 0) {
    for (const line of info.stdout.split(/\r?\n/)) {
      // zipinfo marks symlinks with 'l' in mode field (lrwxr-xr-x)
      if (/^l[\-rwxstST]+\s/.test(line.trim())) throw new Error(`zip inseguro (symlink): ${line.trim()}`)
    }
  }
}

function verifyTarSafe(file: string) {
  const list = spawnSync("tar", ["-tf", file], { encoding: "utf8" })
  if (list.status !== 0) throw new Error(`não foi possível inspecionar tar: ${list.stderr || list.stdout}`)
  for (const line of list.stdout.split(/\r?\n/).filter(Boolean)) {
    if (line.startsWith("/") || line.match(/^[A-Za-z]:/)) throw new Error(`tar inseguro (path absoluto): ${line}`)
    if (line.split("/").includes("..")) throw new Error(`tar inseguro (path traversal): ${line}`)
  }
  // best-effort symlink/hardlink detection
  const verbose = spawnSync("tar", ["-tvf", file], { encoding: "utf8" })
  if (verbose.status === 0) {
    for (const line of verbose.stdout.split(/\r?\n/)) {
      const t = line.trim()
      if (!t) continue
      if (t.startsWith("l") || t.startsWith("h")) throw new Error(`tar inseguro (link): ${t}`)
    }
  }
}

function extractArtifact(file: string, format: string, targetDir: string) {
  mkdirSync(targetDir, { recursive: true })
  if (format === "zip") {
    verifyZipSafe(file)
    const r = spawnSync("unzip", ["-oq", file, "-d", targetDir], { encoding: "utf8" })
    if (r.status !== 0) throw new Error(r.stderr || r.stdout || "falha ao extrair zip")
    return
  }
  if (format === "tar.gz" || format === "tar.xz") {
    verifyTarSafe(file)
    const r = spawnSync("tar", ["-xf", file, "-C", targetDir], { encoding: "utf8" })
    if (r.status !== 0) throw new Error(r.stderr || r.stdout || "falha ao extrair tar")
    return
  }
  if (format === "raw") {
    const base = path.basename(file)
    copyFileSafe(file, path.join(targetDir, base))
    return
  }
  throw new Error(`formato não suportado: ${format}`)
}

function copyFileSafe(src: string, dest: string) {
  mkdirSync(path.dirname(dest), { recursive: true })
  const tmp = dest + ".tmp"
  // stream copy to avoid loading large artifacts/models in memory
  const { copyFileSync } = require("node:fs") as typeof import("node:fs")
  copyFileSync(src, tmp)
  renameSync(tmp, dest)
}

function depIsValid(dep: ExternalDependency, state: DepState | undefined, dataHome: string) {
  if (!state || state.status !== "valid") return false
  if (state.version !== dep.version) return false
  // verify declared files/commands quickly
  for (const v of dep.verify?.values ?? []) {
    if (dep.verify?.type === "file") {
      const p = v.startsWith("/") ? v : path.join(dataHome, v)
      if (!existsSync(p)) return false
    }
  }
  return true
}

export function loadLocalExternalManifest(assetsRoot: string, platform: string) {
  const p = resolveManifestPath(assetsRoot, platform)
  if (!p) return undefined
  return { path: p, manifest: loadExternalManifest(p) }
}

export function planExternalDeps(opts: ExternalDepsOptions) {
  const sys = detectSystem()
  const local = loadLocalExternalManifest(opts.assetsRoot, sys.platformKey)
  const state = readExternalState()
  const actions: Array<{ dep: ExternalDependency; action: "install" | "update" | "repair" | "skip" | "manual"; reason: string }> = []
  if (!local) return { sys, manifest: undefined, state, actions, errors: [`manifest local não encontrado para ${sys.platformKey}`] }
  const validation = validateManifest(local.manifest)
  for (const dep of local.manifest.dependencies) {
    const st = state.dependencies[dep.id]
    if (depIsValid(dep, st, opts.dataHome)) { actions.push({ dep, action: "skip", reason: "válido" }); continue }
    if (!st) actions.push({ dep, action: "install", reason: "ausente" })
    else if (st.version !== dep.version) actions.push({ dep, action: "update", reason: `versão ${st.version ?? "?"} -> ${dep.version}` })
    else actions.push({ dep, action: "repair", reason: st.status || "inválido" })
  }
  return { sys, manifest: local.manifest, manifestPath: local.path, state, actions, errors: validation.errors }
}

export async function validateExternalDeps(opts: ExternalDepsOptions & { skipCommands?: boolean }) {
  const plan = planExternalDeps(opts)
  const result: Record<string, DepState> = {}
  for (const a of plan.actions) {
    const dep = a.dep
    let status: DepState["status"] = "valid"
    let detail = "ok"
    try {
      if (dep.verify?.type === "file") {
        for (const v of dep.verify.values) {
          const p = v.startsWith("/") ? v : path.join(opts.dataHome, v)
          if (!existsSync(p)) { status = "missing"; detail = `arquivo ausente: ${v}`; break }
        }
      } else if (dep.verify?.type === "command") {
        if (opts.skipCommands) {
          status = "unknown"
          detail = "verificação por comando ignorada (skipCommands)"
        } else {
          // command checks are best-effort; do not execute destructive commands
          const cmd = dep.verify.values[0]
          if (cmd) {
            const r = spawnSync(process.platform === "win32" ? "cmd" : "bash", process.platform === "win32" ? ["/c", cmd] : ["-lc", cmd], { encoding: "utf8", timeout: 5000 })
            if (r.status !== 0) { status = "missing"; detail = `comando falhou: ${cmd}` }
          }
        }
      } else {
        status = "unknown"
        detail = "sem verificação declarada"
      }
    } catch (e) {
      status = "degraded"
      detail = e instanceof Error ? e.message : String(e)
    }
    result[dep.id] = {
      id: dep.id,
      version: dep.version,
      platform: plan.sys.platformKey,
      status,
      lastValidatedAt: now(),
      detail,
    }
    upsertDepState(result[dep.id])
  }
  writeValidation(result)
  const values = Object.values(result)
  const allValid = values.length > 0 && values.every((r) => r.status === "valid")
  const hasBad = values.some((r) => r.status === "missing" || r.status === "corrupted" || r.status === "misconfigured")
  // Only mark installation.valid when everything was actually validated as valid.
  // "unknown"/partial means "not fully validated" — do not claim valid.
  markInstallationValid(allValid && !hasBad, allValid ? "validation ok" : hasBad ? "validation found issues" : "validation incomplete/unknown")
  return { sys: plan.sys, result, ok: !hasBad }
}

export async function installExternalDeps(opts: ExternalDepsOptions & { ids?: string[]; force?: boolean; skipCommands?: boolean }) {
  const runId = rid()
  const lock = acquireExternalLock()
  if (!lock) throw new Error("outra instalação de dependências externas está em andamento")
  try {
    const plan = planExternalDeps(opts)
    emit(opts, runId, { phase: "detect_system", id: "system", name: "Sistema", status: "ok", message: `${plan.sys.platformKey} ${plan.sys.distro ?? ""} ${plan.sys.distroVersion ?? ""}`.trim() })
    if (!plan.manifest) {
      emit(opts, runId, { phase: "error", id: "manifest", name: "Manifesto", status: "failed", error: { code: "manifest_missing", message: plan.errors.join("; ") } })
      return { ok: false, sys: plan.sys, actions: [], errors: plan.errors }
    }
    const selected = plan.actions.filter((a) => (opts.ids?.length ? opts.ids.includes(a.dep.id) : true))
    const errors: string[] = []
    for (const action of selected) {
      const dep = action.dep
      if (action.action === "skip" && !opts.force) {
        emit(opts, runId, { phase: "skip", id: dep.id, name: dep.name, status: "skipped", message: action.reason })
        continue
      }
      emit(opts, runId, { phase: "install", id: dep.id, name: dep.name, status: "running", message: action.reason })
      try {
        if (opts.dryRun) {
          emit(opts, runId, { phase: "install", id: dep.id, name: dep.name, status: "skipped", message: "dry-run (nenhuma alteração)" })
          continue
        }
        const depDir = path.join(opts.dataHome, "bootstrap", "cache", dep.id, dep.version)
        mkdirSync(depDir, { recursive: true })
        const artifactName = (art: { url: string; id: string }) => {
          try { return path.basename(new URL(art.url).pathname) || art.id } catch { return path.basename(art.url) || art.id }
        }
        // download/verify artifacts
        for (const art of dep.artifacts ?? []) {
          const name = artifactName(art)
          const out = path.join(depDir, name)
          await downloadFile(art.url, out, art.sha256, (bytesDone, bytesTotal) => {
            emit(opts, runId, { phase: "download", id: dep.id, name: dep.name, status: "running", progress: { bytesDone, bytesTotal, current: bytesDone, total: bytesTotal } })
          }, opts.assetsRoot)
          if (art.sha256) {
            const got = await sha256File(out)
            if (got.toLowerCase() !== art.sha256.toLowerCase()) throw new Error(`sha256 inválido: ${art.id}`)
          }
        }
        // install strategy
        if (dep.install?.strategy === "extract") {
          const target = safeJoin(opts.dataHome, dep.install.target ?? dep.id)
          mkdirSync(target, { recursive: true })
          for (const art of dep.artifacts ?? []) {
            const name = artifactName(art)
            const out = path.join(depDir, name)
            if (art.format === "raw") {
              copyFileSafe(out, path.join(target, name))
            } else {
              extractArtifact(out, art.format, target)
            }
          }
        } else if (dep.install?.strategy === "copy") {
          const target = safeJoin(opts.dataHome, dep.install.target ?? dep.id)
          mkdirSync(target, { recursive: true })
          for (const art of dep.artifacts ?? []) {
            const name = artifactName(art)
            copyFileSafe(path.join(depDir, name), path.join(target, name))
          }
        } else if (dep.install?.strategy === "none" || dep.install?.strategy === "script" || dep.install?.strategy === "system-package" || dep.install?.strategy === "uv") {
          // handled by dedicated bootstrap steps (scripts/system/uv) to keep security boundary.
          emit(opts, runId, { phase: "install", id: dep.id, name: dep.name, status: "skipped", message: `estratégia ${dep.install?.strategy} delegada ao bootstrap/script seguro (não executada aqui)` })
          upsertDepState({ id: dep.id, version: dep.version, platform: plan.sys.platformKey, status: "unknown", lastValidatedAt: now(), path: dep.install?.target ? path.join(opts.dataHome, dep.install.target) : undefined, detail: `delegado:${dep.install?.strategy}` })
          continue
        }
        upsertDepState({ id: dep.id, version: dep.version, platform: plan.sys.platformKey, status: "valid", installedAt: now(), lastValidatedAt: now(), path: dep.install?.target ? path.join(opts.dataHome, dep.install.target) : undefined, detail: "instalado" })
        emit(opts, runId, { phase: "install", id: dep.id, name: dep.name, status: "ok", message: "ok" })
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        errors.push(`${dep.id}: ${msg}`)
        upsertDepState({ id: dep.id, version: dep.version, platform: plan.sys.platformKey, status: "corrupted", lastValidatedAt: now(), detail: msg })
        emit(opts, runId, { phase: "error", id: dep.id, name: dep.name, status: "failed", error: { code: "install_failed", message: msg }, retryable: true })
      }
    }
    const validation = await validateExternalDeps({ ...opts, skipCommands: opts.dryRun ? true : opts.skipCommands })
    const ok = errors.length === 0 && !validation.result ? false : errors.length === 0 && !Object.values(validation.result).some((r) => r.status === "missing" || r.status === "corrupted" || r.status === "misconfigured")
    return { ok, sys: plan.sys, actions: selected.map((a) => a.dep.id), errors, validation: validation.result }
  } finally {
    lock()
  }
}
