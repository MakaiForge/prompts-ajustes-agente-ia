import { spawn } from "node:child_process"
import {
  appendFileSync,
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { createHash, randomBytes } from "node:crypto"
import { applyEdits, modify } from "jsonc-parser"
import {
  formatIdleTime,
  openCode2ApiPresence,
  openCode2ApiPresenceSnapshot,
  parseIdleTime,
  startOpenCode2ApiPresenceSweeper,
} from "./opencode2api-presence"

type Config = {
  listen?: string
  webui?: {
    enabled?: boolean
    listen?: string
    username?: string
    password?: string
    // Written by opencode2api after it migrates `password` on first start.
    password_hash?: string
    session_ttl_minutes?: number
  }
  server_keys?: string[]
  [k: string]: unknown
}

// Another Makai instance may read this file at any moment: a rename is atomic, a direct write is not, and a reader
// catching a half-written config used to regenerate the server key and WebUI password behind a running gateway.
function writeJsonAtomic(file: string, value: unknown) {
  const temp = `${file}.${process.pid}.tmp`
  writeFileSync(temp, JSON.stringify(value, null, 2) + "\n", "utf8")
  renameSync(temp, file)
}

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}
function configHomeDir() {
  return process.env.MAKAICODE_CONFIG_DIR ?? process.env.OPENCODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "makai")
}
export function serviceDir() {
  return process.env.MAKAICODE_OPENCODE2API_HOME ?? path.join(dataHome(), "opencode2api")
}

function presenceFile() {
  return path.join(serviceDir(), "presence.json")
}

export function loadOpenCode2ApiIdleTime() {
  try {
    const raw = JSON.parse(readFileSync(presenceFile(), "utf8")) as { idleMs?: unknown }
    if (typeof raw.idleMs === "number" && Number.isFinite(raw.idleMs) && raw.idleMs >= 0) return raw.idleMs
  } catch {}
  return undefined
}

export function saveOpenCode2ApiIdleTime(ms: number) {
  const dir = serviceDir()
  mkdirSync(dir, { recursive: true })
  const file = presenceFile()
  const tmp = file + ".tmp"
  writeFileSync(tmp, JSON.stringify({ idleMs: Math.floor(ms), updatedAt: new Date().toISOString() }, null, 2) + "\n")
  renameSync(tmp, file)
  openCode2ApiPresence.setIdleMs(ms)
  return ms
}

export function getOpenCode2ApiIdleTime() {
  return loadOpenCode2ApiIdleTime() ?? openCode2ApiPresence.idleMs
}
function binName() { return process.platform === "win32" ? "opencode2api.exe" : "opencode2api" }
function pidFile() { return path.join(serviceDir(), "opencode2api.pid") }
function dataBin() { return path.join(dataHome(), "bin", binName()) }

function candidates() {
  const env = process.env.MAKAICODE_OPENCODE2API_BIN ?? process.env.OPENCODE2API_BIN
  const execDir = path.dirname(process.execPath)
  const here = process.cwd()
  const platform = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "darwin" : "linux"
  const arch = process.arch === "arm64" ? "arm64" : "x64"
  return [
    env,
    dataBin(),
    path.join(execDir, binName()),
    path.join(execDir, "opencode2api", binName()),
    path.join(execDir, "..", "assets", "opencode2api", `${platform}-${arch}`, binName()),
    path.join(serviceDir(), binName()),
    path.join(here, "opencode2api", binName()),
  ].filter((v): v is string => !!v)
}

export function findOpenCode2ApiBin() {
  for (const c of candidates()) { try { if (existsSync(c)) return c } catch {} }
}

function findBin() {
  return findOpenCode2ApiBin()
}

function parseListen(addr: string | undefined, fallback: { host: string; port: number }) {
  if (!addr) return fallback
  const m = addr.match(/^(.*):(\d+)$/)
  if (!m) return fallback
  const host = m[1] === "" || m[1] === "0.0.0.0" ? "127.0.0.1" : m[1]
  return { host, port: Number(m[2]) }
}

function listening(host: string, port: number, ms = 250) {
  return new Promise<boolean>((resolve) => {
    const s = net.createConnection({ host, port })
    const done = (v: boolean) => { try { s.destroy() } catch {}; resolve(v) }
    s.once("connect", () => done(true))
    s.once("error", () => done(false))
    setTimeout(() => done(false), ms).unref()
  })
}

function pidAlive(pid: number) {
  if (!pid || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch { return false }
}
function readPid() {
  try { const raw = readFileSync(pidFile(), "utf8").trim(); const pid = Number(raw); return Number.isFinite(pid) ? pid : undefined } catch {}
}
function clearPid() { try { unlinkSync(pidFile()) } catch {} }

function stripJsonc(input: string) {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/,\s*([}\]])/g, "$1")
}

async function probeKey(apiBase: string, key?: string): Promise<"ok" | "unauthorized" | "unreachable"> {
  try {
    const headers: Record<string, string> = {}
    if (key) headers.Authorization = `Bearer ${key}`
    const res = await fetch(`${apiBase.replace(/\/$/, "")}/models`, { headers, signal: AbortSignal.timeout(2500) })
    if (res.status === 401 || res.status === 403) return "unauthorized"
    return res.ok ? "ok" : "unreachable"
  } catch {
    return "unreachable"
  }
}

async function fetchModels(apiBase: string, key?: string): Promise<Record<string, { name: string }>> {
  const out: Record<string, { name: string }> = {}
  try {
    const headers: Record<string, string> = {}
    if (key) headers.Authorization = `Bearer ${key}`
    const res = await fetch(`${apiBase.replace(/\/$/, "")}/models`, { headers, signal: AbortSignal.timeout(2500) })
    if (!res.ok) return out
    const data = await res.json() as any
    const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : []
    for (const m of list) {
      const id = typeof m === "string" ? m : m?.id ?? m?.name
      if (!id || typeof id !== "string") continue
      out[id] = { name: typeof m?.name === "string" ? m.name : id }
    }
  } catch {}
  return out
}

async function writeProviderSnippet(dir: string, cfg: Config) {
  const listen = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
  const api = `http://${listen.host}:${listen.port}/v1`
  const models = await fetchModels(api, key)
  const snippet = {
    provider: {
      opencode2api: {
        npm: "@ai-sdk/openai-compatible",
        name: "OpenCode2API (local)",
        options: {
          baseURL: api,
          apiKey: key ?? "",
        },
        models,
      },
    },
  }
  const native = {
    name: "OpenCode2API",
    package: "aisdk:@ai-sdk/openai-compatible",
    settings: {
      baseURL: api,
      apiKey: key ?? "",
    },
    models,
  }
  try { writeFileSync(path.join(dir, "provider-snippet.json"), JSON.stringify({ ...snippet, providers: { opencode2api: native } }, null, 2) + "\n", "utf8") } catch {}

  const mergeInto = (dir: string, names: string[]) => {
    for (const name of names) {
      const file = path.join(dir, name)
      if (!existsSync(file)) continue
      try {
        const raw = readFileSync(file, "utf8")
        const parsed = JSON.parse(stripJsonc(raw))
        parsed.provider = parsed.provider && typeof parsed.provider === "object" ? parsed.provider : {}
        const prev = parsed.provider.opencode2api
        const prevModels = prev?.models && typeof prev.models === "object" ? prev.models : {}
        const mergedModels = Object.keys(models).length ? models : prevModels
        parsed.provider.opencode2api = { ...(prev && typeof prev === "object" ? prev : {}), ...snippet.provider.opencode2api, models: Object.keys(mergedModels).length ? mergedModels : (prevModels ?? {}) }
        parsed.providers = parsed.providers && typeof parsed.providers === "object" ? parsed.providers : {}
        const prevN = (parsed.providers as any).opencode2api
        const prevNModels = prevN?.models && typeof prevN.models === "object" ? prevN.models : {}
        const mergedNModels = Object.keys(models).length ? models : prevNModels
        ;(parsed.providers as any).opencode2api = { ...(prevN && typeof prevN === "object" ? prevN : {}), ...native, models: Object.keys(mergedNModels).length ? mergedNModels : (prevNModels ?? {}) }
        const live = Object.keys(mergedModels)
        if (live.length && typeof parsed.model === "string" && parsed.model.startsWith("opencode2api/")) {
          const id = parsed.model.slice("opencode2api/".length)
          if (!mergedModels[id]) parsed.model = `opencode2api/${live[0]}`
        }
        if (dir === configHomeDir()) {
          const plug = "{env:MAKAICODE_CONFIG_DIR}/plugins/opencode-runtime-fallback"
          const parr = Array.isArray((parsed as any).plugin) ? (parsed as any).plugin : Array.isArray((parsed as any).plugins) ? (parsed as any).plugins : []
          const hasPlug = parr.some((p: any) => String(typeof p === "string" ? p : p?.package ?? "").includes("opencode-runtime-fallback"))
          if (!hasPlug) (parsed as any).plugin = [...parr, plug]
        }
        if (name.endsWith(".jsonc")) {
          const companion = path.join(dir, "opencode2api.provider.json")
          writeFileSync(companion, JSON.stringify({ ...snippet, providers: { opencode2api: native } }, null, 2) + "\n", "utf8")
          if (!/\/\/|\/\*/.test(raw)) {
            writeFileSync(file, JSON.stringify(parsed, null, 2) + "\n", "utf8")
          } else {
            const fmt = { formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" } }
            let next = raw
            const patch = (pathArr: (string | number)[], value: unknown) => {
              next = applyEdits(next, modify(next, pathArr, value, fmt))
            }
            patch(["provider", "opencode2api"], parsed.provider.opencode2api)
            patch(["providers", "opencode2api"], (parsed.providers as any).opencode2api)
            if (typeof parsed.model === "string") patch(["model"], parsed.model)
            if (Array.isArray((parsed as any).plugin)) patch(["plugin"], (parsed as any).plugin)
            if (next !== raw) writeFileSync(file, next, "utf8")
          }
        } else {
          writeFileSync(file, JSON.stringify(parsed, null, 2) + "\n", "utf8")
        }
      } catch {}
    }
  }

  // merge into Makai config and official OpenCode config
  mergeInto(configHomeDir(), ["makai.jsonc", "makai.json", "opencode.jsonc", "opencode.json"])
  const official = path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "opencode")
  if (official !== configHomeDir()) mergeInto(official, ["opencode.jsonc", "opencode.json"])

  const json = path.join(configHomeDir(), "makai.json")
  const existing = ["makai.json", "makai.jsonc", "opencode.json", "opencode.jsonc"].map((n) => path.join(configHomeDir(), n))
  if (!existing.some((f) => existsSync(f))) {
    try {
      mkdirSync(configHomeDir(), { recursive: true })
      writeFileSync(json, JSON.stringify({ "$schema": "https://opencode.ai/config.json", provider: snippet.provider, providers: { opencode2api: native } }, null, 2) + "\n", "utf8")
    } catch {}
  }
}

// The WebUI hashes its password into `password_hash` on first start, so the plaintext is kept here (0600) for the
// onboarding. `webui_password_hash` records which hash it belongs to: a password changed in the WebUI invalidates it.
let knownWebuiPassword: string | undefined

function readConnectionInfo(dir: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(readFileSync(path.join(dir, "connection.json"), "utf8"))
  } catch {}
}

function writeConnectionInfo(dir: string, cfg: Config) {
  try {
    const listen = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
    const webui = parseListen(cfg.webui?.listen, { host: "127.0.0.1", port: 9091 })
    const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
    const info = {
      api: `http://${listen.host}:${listen.port}/v1`,
      listen: `${listen.host}:${listen.port}`,
      webui: cfg.webui?.enabled === false ? undefined : `http://${webui.host}:${webui.port}`,
      webui_user: cfg.webui?.username,
      webui_password: knownWebuiPassword,
      webui_password_hash: cfg.webui?.password_hash,
      server_key: key,
      config: path.join(dir, "config.json"),
      updatedAt: new Date().toISOString(),
    }
    const file = path.join(dir, "connection.json")
    writeFileSync(file, JSON.stringify(info, null, 2) + "\n", "utf8")
    // The file holds the server key and possibly the WebUI password.
    chmodSync(file, 0o600)
  } catch {}
}

// After the service migrated the plaintext password to its hash, associate the saved password with that hash.
function syncWebuiPassword(dir: string) {
  if (!knownWebuiPassword) return
  try {
    const cfg = JSON.parse(readFileSync(path.join(dir, "config.json"), "utf8")) as Config
    if (cfg.webui?.password_hash) writeConnectionInfo(dir, cfg)
  } catch {}
}

function ensureConfig(dir: string) {
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, "config.json")
  let cfg: Config = {}
  if (existsSync(file)) {
    try {
      cfg = JSON.parse(readFileSync(file, "utf8")) as Config
    } catch {
      const backup = `${file}.corrupt-${Date.now()}`
      try { renameSync(file, backup) } catch {}
      process.stderr.write(`[makai] opencode2api config unreadable; backed up to ${backup} and regenerating credentials\n`)
    }
  }
  let changed = !existsSync(file)
  // Fork Makai: default/migrate to 9090/9091 to avoid conflict with standalone 2API on 8080/8081.
  if (cfg.listen === "127.0.0.1:8080") { cfg.listen = "127.0.0.1:9090"; changed = true }
  if (!cfg.listen) { cfg.listen = "127.0.0.1:9090"; changed = true }
  if (!Array.isArray(cfg.server_keys) || cfg.server_keys.length === 0) { cfg.server_keys = [`makai-${randomBytes(12).toString("hex")}`]; changed = true }
  const webui = (cfg.webui ?? {}) as NonNullable<Config["webui"]>
  if (webui.enabled === undefined) { webui.enabled = true; changed = true }
  if (webui.listen === "127.0.0.1:8081") { webui.listen = "127.0.0.1:9091"; changed = true }
  if (!webui.listen) { webui.listen = "127.0.0.1:9091"; changed = true }
  if (!webui.username) { webui.username = "admin"; changed = true }
  let generatedPassword: string | undefined
  if (!webui.password && !webui.password_hash) { webui.password = "1234567890"; generatedPassword = webui.password; changed = true }
  if (!webui.session_ttl_minutes) { webui.session_ttl_minutes = 720; changed = true }
  cfg.webui = webui
  const prevConnection = readConnectionInfo(dir)
  if (webui.password) knownWebuiPassword = webui.password
  else if (
    prevConnection?.webui_password &&
    // An unhashed previous entry is the plaintext the service just migrated; a different hash means the password
    // was changed in the WebUI since, and the saved one is stale.
    (!prevConnection.webui_password_hash || prevConnection.webui_password_hash === webui.password_hash)
  )
    knownWebuiPassword = prevConnection.webui_password as string
  else knownWebuiPassword = undefined
  const hasZen = Array.isArray((cfg as any).zen_keys) && (cfg as any).zen_keys.length > 0
  const hasGo = Array.isArray((cfg as any).go_keys) && (cfg as any).go_keys.length > 0
  const hasOAuth = !!(cfg as any).go_oauth || !!(cfg as any).zen_oauth
  const hasUpstream = hasZen || hasGo || hasOAuth
  // opencode2api >= 1.5.2 refuses to start without an upstream: anonymous is a valid fallback, but do not force it when keys/OAuth are configured.
  if (!hasUpstream && cfg.anonymous !== true) { cfg.anonymous = true; changed = true }
  // Chave upstream real configurada => modo anônimo desligado.
  if (hasUpstream && cfg.anonymous === true) { cfg.anonymous = false; changed = true }
  const warp = ((cfg as any).warp ?? {}) as Record<string, unknown>
  if ((cfg as any).warp === undefined) {
    ;(cfg as any).warp = { enabled: true, pool_size: 2, stack: "ipv6" }
    changed = true
  } else {
    if (warp.enabled === undefined) { warp.enabled = true; changed = true }
    if (warp.pool_size === undefined) { warp.pool_size = 2; changed = true }
    if (warp.stack === undefined) { warp.stack = "ipv6"; changed = true }
    ;(cfg as any).warp = warp
  }
  const upstream = (cfg.upstream ?? {}) as Record<string, string>
  if (!upstream.zen) { upstream.zen = "https://opencode.ai/zen"; changed = true }
  if (!upstream.go) { upstream.go = "https://opencode.ai/zen/go"; changed = true }
  if (!upstream.anonymous) { upstream.anonymous = "https://opencode.ai/inference"; changed = true }
  cfg.upstream = upstream
  if (changed) writeJsonAtomic(file, cfg)
  if (!hasUpstream) {
    process.stderr.write(
      `[makai] opencode2api sem chave Zen/Go configurada (fallback anônimo temporário). Configure a chave: makai opencode2api setup (ou makai bootstrap run). Zen: https://opencode.ai/zen | Go: https://opencode.ai/zen/go\n`,
    )
  }
  if (generatedPassword) {
    process.stderr.write(
      `[makai] opencode2api WebUI credentials: ${webui.username} / ${generatedPassword} (saved in ${path.join(dir, "connection.json")})\n`,
    )
  }
  writeConnectionInfo(dir, cfg)
  return { file, cfg }
}

async function waitForListen(host: string, port: number, attempts = 20, ms = 150) {
  for (let i = 0; i < attempts; i++) { if (await listening(host, port, ms)) return true; await new Promise((r) => setTimeout(r, ms)) }
  return false
}

/** Replaces the WebUI administrator password and restarts the local gateway so it takes effect. */
export async function setOpenCode2ApiWebuiPassword(password: string) {
  if (password.length < 10) throw new Error("webui password must contain at least 10 characters")
  const dir = serviceDir()
  const file = path.join(dir, "config.json")
  if (!existsSync(file)) throw new Error(`opencode2api config not found at ${file}`)
  const cfg = JSON.parse(readFileSync(file, "utf8")) as Config
  const webui = (cfg.webui ?? {}) as NonNullable<Config["webui"]>
  webui.password = password
  delete webui.password_hash
  cfg.webui = webui
  writeJsonAtomic(file, cfg)
  knownWebuiPassword = password

  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  const pid = readPid()
  if (pid && pidAlive(pid)) {
    try { process.kill(pid, "SIGTERM") } catch {}
    clearPid()
  }
  for (let i = 0; i < 50 && (await listening(addr.host, addr.port, 100)); i++) {
    await new Promise((r) => setTimeout(r, 100))
  }
  if (await listening(addr.host, addr.port, 200)) {
    throw new Error(`opencode2api is still listening at ${addr.host}:${addr.port}: stop the process owning the port and try again`)
  }
  await ensureOpenCode2ApiBackground()
  return { file, webui: cfg.webui?.listen, username: webui.username ?? "admin" }
}

// A supervisor keeps the gateway alive after this process exits: if it dies (crash, kill, OOM), the exit handler
// restarts it with a delay. The pid file doubles as the lock so only one supervisor runs at a time, whether it was
// started from the terminal binary or from Electron.
// The gateway pid file is the lock: the supervisor writes its child's pid there, so a healthy gateway means a
// supervisor is already managing it. Returns the gateway pid when one is alive.
function supervisedPid() {
  const pid = readPid()
  return pid && pidAlive(pid) ? pid : undefined
}

function supervisorPid() {
  try {
    const pid = Number(readFileSync(path.join(serviceDir(), "opencode2api.supervisor.pid"), "utf8").trim())
    return Number.isFinite(pid) && pidAlive(pid) ? pid : undefined
  } catch { return undefined }
}

async function freePort(port: number) {
  try {
    if (process.platform === "win32") {
      Bun.spawnSync(["cmd", "/c", `for /f "tokens=5" %a in ('netstat -aon ^| findstr :${port} ^| findstr LISTENING') do taskkill /F /PID %a`])
      return
    }
    const out = Bun.spawnSync(["bash", "-lc", `ss -ltnpH 'sport = :${port}' | sed -n 's/.*pid=\\([0-9]*\\).*/\\1/p' | sort -u`])
    const pids = new TextDecoder().decode(out.stdout).trim().split(/\s+/).filter(Boolean)
    for (const pid of pids) { try { process.kill(Number(pid), "SIGTERM") } catch {} }
    if (pids.length) await new Promise((r) => setTimeout(r, 400))
    const out2 = Bun.spawnSync(["bash", "-lc", `ss -ltnpH 'sport = :${port}' | sed -n 's/.*pid=\\([0-9]*\\).*/\\1/p' | sort -u`])
    for (const pid of new TextDecoder().decode(out2.stdout).trim().split(/\s+/).filter(Boolean)) { try { process.kill(Number(pid), "SIGKILL") } catch {} }
  } catch {}
}

function startSupervisor(dir: string, bin: string, file: string) {
  // `node -e` is a flag, not a script path, so the argument list does not contain "opencode2api-supervise":
  // the marker lives in the script body instead, which keeps the spawn self-filter below from matching it.
  const script = [
    'const { spawn } = require("node:child_process")',
    'const { openSync, closeSync, writeFileSync, unlinkSync } = require("node:fs")',
    "const [bin, file, dir, host, port] = process.argv.slice(1)",
    `process.title = "opencode2api-supervise"`,
    "let child",
    "let stopping = false",
    "const start = () => {",
    "  const out = openSync(require(\"node:path\").join(dir, \"opencode2api.out.log\"), \"a\")",
    "  const err = openSync(require(\"node:path\").join(dir, \"opencode2api.err.log\"), \"a\")",
    "  child = spawn(bin, [\"-config\", file], { cwd: require(\"node:path\").dirname(bin), stdio: [\"ignore\", out, err], windowsHide: true, env: process.env })",
    "  closeSync(out); closeSync(err)",
    "  writeFileSync(require(\"node:path\").join(dir, \"opencode2api.pid\"), String(child.pid) + \"\\n\")",
    "  child.on(\"exit\", (code, signal) => { if (stopping) return; setTimeout(start, 1500) })",
    "}",
    // Watchdog: a gateway that stays alive but stops answering (hung upstream, exhausted WARP pool) is restarted.
    // Two consecutive failures are required so a single slow request does not trigger a restart.
    "let failures = 0",
    "const probe = () => {",
    "  if (stopping || !child || child.exitCode !== null) return",
    "  const socket = require(\"node:net\").createConnection({ host, port })",
    "  const done = (ok) => {",
    "    try { socket.destroy() } catch {}",
    "    failures = ok ? 0 : failures + 1",
    "    if (failures >= 2) { failures = 0; try { child.kill(\"SIGKILL\") } catch {} }",
    "  }",
    "  socket.setTimeout(5000, () => done(false))",
    "  socket.once(\"connect\", () => done(true))",
    "  socket.once(\"error\", () => done(false))",
    "}",
    "setInterval(probe, 30000).unref()",
    "const stop = () => {",
    "  stopping = true",
    "  const cleanup = () => {",
    "    try { unlinkSync(require(\"node:path\").join(dir, \"opencode2api.pid\")) } catch {}",
    "    process.exit(0)",
    "  }",
    "  if (!child || child.exitCode !== null) return cleanup()",
    "  child.once(\"exit\", cleanup)",
    "  try { child.kill(\"SIGTERM\") } catch { cleanup() }",
    "  setTimeout(() => { try { child && child.kill(\"SIGKILL\") } catch {}; cleanup() }, 5000)",
    "}",
    "process.on(\"SIGTERM\", stop); process.on(\"SIGINT\", stop)",
    "writeFileSync(require(\"node:path\").join(dir, \"opencode2api.supervisor.pid\"), String(process.pid) + \"\\n\")",
    "start()",
  ].join("\n")
  const out = openSync(path.join(dir, "opencode2api.supervisor.log"), "a")
  const err = openSync(path.join(dir, "opencode2api.supervisor.log"), "a")
  try {
    const addr = parseListen(JSON.parse(readFileSync(file, "utf8")).listen, { host: "127.0.0.1", port: 9090 })
    const child = spawn(process.execPath, ["-e", script, bin, file, dir, addr.host, String(addr.port)], {
      cwd: path.dirname(bin),
      detached: true,
      stdio: ["ignore", out, err],
      windowsHide: true,
      // The supervisor must run as a JS runtime, not as the app binary (Electron needs ELECTRON_RUN_AS_NODE;
      // Bun-compiled makai binaries need BUN_BE_BUN=1, otherwise `-e` is parsed as a CLI flag and spams logs).
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", BUN_BE_BUN: "1" },
    })
    child.unref()
    return child.pid
  } finally {
    try { closeSync(out) } catch {}
    try { closeSync(err) } catch {}
  }
}

/** Stops the supervisor and the gateway it manages. Returns whether anything was stopped. */
export async function stopOpenCode2ApiBackground() {
  stopOpenCode2ApiModelWatcher()
  // Signal the supervisor first: it terminates its gateway child and removes both pid files. Killing the
  // gateway directly would only make the supervisor restart it.
  const sup = supervisorPid()
  let stopped = false
  if (sup) {
    try { process.kill(sup, "SIGTERM"); stopped = true } catch {}
    for (let i = 0; i < 80 && pidAlive(sup); i++) await new Promise((r) => setTimeout(r, 100))
    if (pidAlive(sup)) { try { process.kill(sup, "SIGKILL") } catch {} }
  }
  const pid = readPid()
  if (pid && pidAlive(pid)) {
    try { process.kill(pid, "SIGTERM"); stopped = true } catch {}
    for (let i = 0; i < 30 && pidAlive(pid); i++) await new Promise((r) => setTimeout(r, 100))
    if (pidAlive(pid)) { try { process.kill(pid, "SIGKILL") } catch {} }
  }
  clearPid()
  return stopped
}

/** Restarts the gateway under the supervisor (stops whatever is running, then ensures it is up again). */
export async function restartOpenCode2ApiBackground() {
  await stopOpenCode2ApiBackground()
  await ensureOpenCode2ApiBackground()
  const cfg = JSON.parse(readFileSync(path.join(serviceDir(), "config.json"), "utf8")) as Config
  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  return { listening: await listening(addr.host, addr.port), supervisor: supervisedPid(), gateway: readPid() }
}

let stopHooked = false
export function registerOpenCode2ApiAutoStop() {
  if (stopHooked) return
  stopHooked = true
  const stop = () => { void stopOpenCode2ApiBackground().catch(() => {}) }
  process.once("beforeExit", stop)
  process.once("exit", () => { /* best-effort; async not awaited on exit */ })
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.once(sig, () => { void stopOpenCode2ApiBackground().catch(() => {}).finally(() => process.exit(0)) })
  }
}

/** Reports the supervisor/gateway state for `makai opencode2api status`. */
export async function openCode2ApiStatus() {
  let cfg: Config = {}
  try { cfg = JSON.parse(readFileSync(path.join(serviceDir(), "config.json"), "utf8")) as Config } catch {}
  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  const supervisor = supervisedPid()
  const gateway = readPid()
  return {
    supervisor: supervisor ?? null,
    gateway: gateway && pidAlive(gateway) ? gateway : null,
    listening: await listening(addr.host, addr.port),
    address: `${addr.host}:${addr.port}`,
  }
}

let modelWatcher: ReturnType<typeof setInterval> | undefined

async function syncModelsOnce(dir: string, cfg: Config) {
  const listen = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
  const api = `http://${listen.host}:${listen.port}/v1`
  const models = await fetchModels(api, key)
  const ids = Object.keys(models).sort()
  if (!ids.length) return
  const hash = createHash("sha1").update(JSON.stringify(ids)).digest("hex")
  const hashFile = path.join(dir, "models.hash")
  let prev = ""
  try { prev = readFileSync(hashFile, "utf8").trim() } catch {}
  if (prev === hash) return
  await writeProviderSnippet(dir, cfg)
  try { writeFileSync(hashFile, hash + "\n", "utf8") } catch {}
  try { appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api models synced (${ids.length})\n`) } catch {}
}

export function startOpenCode2ApiModelWatcher() {
  if (modelWatcher) return
  const dir = serviceDir()
  const tick = async () => {
    try {
      const file = path.join(dir, "config.json")
      if (!existsSync(file)) return
      const cfg = JSON.parse(readFileSync(file, "utf8")) as Config
      const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
      if (!(await listening(addr.host, addr.port, 300))) return
      await syncModelsOnce(dir, cfg)
    } catch {}
  }
  void tick()
  modelWatcher = setInterval(() => { void tick() }, 30000)
  ;(modelWatcher as any).unref?.()
}

export function stopOpenCode2ApiModelWatcher() {
  if (modelWatcher) { clearInterval(modelWatcher); modelWatcher = undefined }
}

/** Chat-open path: ensure config/anon, (re)start gateway, sync models/provider. */
export async function ensureOpenCode2ApiForChat(opts?: { forceRestart?: boolean; sessionID?: string }) {
  if (process.env.MAKAICODE_OPENCODE2API_DISABLE === "1" || process.env.OPENCODE2API_DISABLE === "1") return
  // Presence is local bookkeeping only: it never pings the gateway and idle
  // expiry never stops it or interrupts a running stream. The sweeper is a
  // plain unref'd interval, started the first time the gateway is used.
  if (!process.env.MAKAICODE_OPENCODE2API_IDLE_MS) {
    const storedIdle = loadOpenCode2ApiIdleTime()
    if (storedIdle !== undefined) openCode2ApiPresence.setIdleMs(storedIdle)
  }
  if (opts?.sessionID) openCode2ApiPresence.touch(opts.sessionID)
  startOpenCode2ApiPresenceSweeper()
  const bin = findBin()
  if (!bin) return
  const dir = serviceDir()
  const { file, cfg } = ensureConfig(dir)
  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })
  const web = parseListen(cfg.webui?.listen, { host: "127.0.0.1", port: 9091 })
  const forceRestart = opts?.forceRestart === true

  // Importante: NÃO reiniciar/matar gateway saudável a cada chat aberto.
  // Isso derrubava streams/chats ativos (multi-chat). Só garantir que esteja rodando.
  if (forceRestart) {
    if (await listening(addr.host, addr.port)) await stopOpenCode2ApiBackground()
    await freePort(addr.port)
    await freePort(web.port)
    startSupervisor(dir, bin, file)
    await waitForListen(addr.host, addr.port, 30, 200)
  } else {
    if (!(await listening(addr.host, addr.port))) {
      if (supervisedPid()) {
        await waitForListen(addr.host, addr.port, 20, 150)
      } else {
        // porta ocupada por processo estranho: tentar liberar só quando não há gateway nosso saudável
        const maybePid = readPid()
        if (!maybePid) {
          await freePort(addr.port)
          await freePort(web.port)
        }
        startSupervisor(dir, bin, file)
        await waitForListen(addr.host, addr.port, 30, 200)
      }
    } else if (!supervisedPid()) {
      // gateway já rodando sem supervisor: adotar sem derrubar só se não for instância/config alheia
      const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
      const auth = await probeKey(`http://${addr.host}:${addr.port}/v1`, key)
      if (auth === "unauthorized") {
        try { appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api port ${addr.port} busy with different config/key; skipping adopt\n`) } catch {}
      } else {
        startSupervisor(dir, bin, file)
      }
    }
  }

  try {
    if (await listening(addr.host, addr.port, 300)) {
      syncWebuiPassword(dir)
      await writeProviderSnippet(dir, cfg)
      const info = { api: `http://${addr.host}:${addr.port}/v1`, listen: `${addr.host}:${addr.port}`, running: true, config: file, updatedAt: new Date().toISOString() }
      writeFileSync(path.join(dir, "status.json"), JSON.stringify(info, null, 2) + "\n", "utf8")
      appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api ready at ${info.api}\n`)
      startOpenCode2ApiModelWatcher()
    } else {
      appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api not reachable at ${addr.host}:${addr.port}\n`)
    }
  } catch {}
}

export async function ensureOpenCode2ApiBackground() {
  if (process.env.MAKAICODE_OPENCODE2API_DISABLE === "1" || process.env.OPENCODE2API_DISABLE === "1") return
  const bin = findBin()
  if (!bin) return
  const dir = serviceDir()
  const { file, cfg } = ensureConfig(dir)
  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 9090 })

  if (!(await listening(addr.host, addr.port))) {
    // A supervisor already owns the gateway: wait for the instance it restarts instead of spawning a second one.
    if (supervisedPid()) {
      await waitForListen(addr.host, addr.port, 20, 150)
    } else {
      startSupervisor(dir, bin, file)
      await waitForListen(addr.host, addr.port, 20, 150)
    }
  } else if (!supervisedPid()) {
    // The gateway is already up (started by an app instance without the supervisor): adopt it so a later crash is
    // still covered, without killing the running process.
    const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
    const auth = await probeKey(`http://${addr.host}:${addr.port}/v1`, key)
    if (auth === "unauthorized") {
      try { appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api port ${addr.port} busy with different config/key; skipping adopt\n`) } catch {}
    } else {
      startSupervisor(dir, bin, file)
    }
  }

  // best-effort: refresh provider snippet/models once service is reachable
  try {
    if (await listening(addr.host, addr.port, 300)) {
      const key = Array.isArray(cfg.server_keys) ? cfg.server_keys[0] : undefined
      const auth = await probeKey(`http://${addr.host}:${addr.port}/v1`, key)
      syncWebuiPassword(dir)
      await writeProviderSnippet(dir, cfg)
      const info = {
        api: `http://${addr.host}:${addr.port}/v1`,
        listen: `${addr.host}:${addr.port}`,
        running: true,
        config: file,
        updatedAt: new Date().toISOString(),
      }
      writeFileSync(path.join(dir, "status.json"), JSON.stringify(info, null, 2) + "\n", "utf8")
      // This runs on every CLI invocation: write to the service log, never to the user's stderr.
      const log = (line: string) => appendFileSync(path.join(dir, "opencode2api.supervisor.log"), line + "\n")
      log(`[makai] opencode2api running at ${info.api} (webui ${cfg.webui?.listen ?? "disabled"})`)
      if (auth === "unauthorized") {
        log(
          `[makai] opencode2api at ${addr.host}:${addr.port} rejected the configured server key: another instance with a different config is probably owning the port (this config: ${file})`,
        )
      }
    } else {
      appendFileSync(path.join(dir, "opencode2api.supervisor.log"), `[makai] opencode2api not reachable at ${addr.host}:${addr.port}\n`)
    }
  } catch {}
}

export async function diagnoseOpenCode2Api() {
  const dir = serviceDir()
  const file = path.join(dir, "config.json")
  const cfg = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as Config : undefined
  const addr = parseListen(cfg?.listen, { host: "127.0.0.1", port: 9090 })
  const web = parseListen(cfg?.webui?.listen, { host: "127.0.0.1", port: 9091 })
  const api = `http://${addr.host}:${addr.port}/v1`
  const portApi = await listening(addr.host, addr.port, 400)
  const portWeb = await listening(web.host, web.port, 400)
  const key = Array.isArray(cfg?.server_keys) ? cfg?.server_keys[0] : undefined
  const models = portApi ? await fetchModels(api, key) : {}
  const auth = portApi ? await probeKey(api, key) : "unreachable"
  const hasZenKey = Array.isArray((cfg as any)?.zen_keys) && (cfg as any).zen_keys.length > 0
  const hasGoKey = Array.isArray((cfg as any)?.go_keys) && (cfg as any).go_keys.length > 0
  const hasOAuth = !!(cfg as any)?.go_oauth || !!(cfg as any)?.zen_oauth
  const serverKeys = Array.isArray(cfg?.server_keys) ? cfg.server_keys.filter((x): x is string => typeof x === "string" && x.trim().length > 0).length : 0
  const warp = ((cfg as any)?.warp ?? {}) as Record<string, unknown>
  return {
    running: portApi,
    api,
    listen: `${addr.host}:${addr.port}`,
    webui: cfg?.webui?.enabled === false ? undefined : `http://${web.host}:${web.port}`,
    webuiRunning: portWeb,
    supervisorPid: supervisorPid(),
    gatewayPid: readPid(),
    auth,
    models: Object.keys(models).length,
    config: file,
    anonymous: cfg?.anonymous === true,
    serverKeys,
    warp: {
      enabled: warp.enabled === true,
      poolSize: typeof warp.pool_size === "number" ? warp.pool_size : undefined,
      stack: typeof warp.stack === "string" ? warp.stack : undefined,
    },
    hasZenKey,
    hasGoKey,
    hasOAuth,
    needsUpstreamCredential: !hasZenKey && !hasGoKey && !hasOAuth,
    presence: openCode2ApiPresenceSnapshot(),
    setupUrls: { zen: "https://opencode.ai/zen", go: "https://opencode.ai/zen/go" },
  }
}

export async function applyOpenCode2ApiUpstreamKey(input: { provider: "zen" | "go"; key: string; restart?: boolean }) {
  const provider = input.provider
  const key = input.key.trim()
  if (!key) throw new Error("key is required")
  if (provider !== "zen" && provider !== "go") throw new Error("provider must be zen or go")
  const dir = serviceDir()
  const file = path.join(dir, "config.json")
  if (!existsSync(file)) ensureConfig(dir)
  const cfg = JSON.parse(readFileSync(file, "utf8")) as Config & Record<string, unknown>
  const field = provider === "zen" ? "zen_keys" : "go_keys"
  const prev = Array.isArray(cfg[field]) ? (cfg[field] as unknown[]) : []
  const filtered = prev.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
  const next = filtered.includes(key) ? filtered : [...filtered, key]
  cfg[field] = next
  // Chave real configurada => não usar modo anônimo.
  cfg.anonymous = false
  writeJsonAtomic(file, cfg)
  if (input.restart) await ensureOpenCode2ApiForChat({ forceRestart: true })
  return { ok: true as const, provider, config: file, keys: next.length, restarted: !!input.restart, anonymous: false }
}

export async function ensureOpenCode2ApiHealthy(opts?: { restartOnFail?: boolean }) {
  const d = await diagnoseOpenCode2Api()
  if (d.running && d.auth !== "unreachable") return { ok: true, restarted: false, diagnosis: d }
  if (!opts?.restartOnFail) return { ok: false, restarted: false, diagnosis: d }
  await ensureOpenCode2ApiForChat({ forceRestart: true })
  const after = await diagnoseOpenCode2Api()
  return { ok: after.running, restarted: true, diagnosis: after }
}

export function openCode2ApiSetupState() {
  const dir = serviceDir()
  const file = path.join(dir, "config.json")
  const cfg = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Config) : undefined
  const hasZenKey = Array.isArray((cfg as any)?.zen_keys) && (cfg as any).zen_keys.length > 0
  const hasGoKey = Array.isArray((cfg as any)?.go_keys) && (cfg as any).go_keys.length > 0
  const hasOAuth = !!(cfg as any)?.go_oauth || !!(cfg as any)?.zen_oauth
  const hasUpstream = hasZenKey || hasGoKey || hasOAuth
  const pw = (cfg?.webui as any)?.password
  const pwh = (cfg?.webui as any)?.password_hash
  const hasDefaultPassword = pw === "1234567890" || (!pw && !pwh)
  return {
    configFile: file,
    configDir: configHomeDir(),
    dataDir: dir,
    hasUpstream,
    hasZenKey,
    hasGoKey,
    hasOAuth,
    anonymous: cfg?.anonymous === true,
    hasDefaultPassword,
    webuiListen: cfg?.webui?.listen ?? "127.0.0.1:9091",
    apiListen: cfg?.listen ?? "127.0.0.1:9090",
  }
}

export async function setupOpenCode2ApiInteractive(opts?: { force?: boolean }) {
  const p = await import("@clack/prompts")
  const { intro, outro, note, text, password, confirm, select, spinner, isCancel, cancel, log } = p
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("setup interativo do 2API precisa de um terminal TTY")
  }

  intro("Makai • Bootstrap do 2API")
  ensureConfig(serviceDir())
  const before = openCode2ApiSetupState()
  const needsKey = opts?.force || !before.hasUpstream
  const needsPassword = opts?.force || before.hasDefaultPassword

  note(
    [
      "A API local do 2API já é criada/configurada automaticamente (server_keys + baseURL).",
      "Falta configurar: chave upstream OpenCode (Zen/Go) e acesso do WebUI.",
      "",
      `Config 2API: ${before.configFile}`,
      `Config Makai: ${before.configDir}`,
      `API local: http://${before.apiListen}/v1`,
      `WebUI: http://${before.webuiListen}`,
    ].join("\n"),
    "Bootstrap",
  )

  if (!needsKey && !needsPassword) {
    outro("2API já está configurado (chave upstream + senha). Use --force para refazer.")
    return { ok: true as const, skipped: true as const }
  }

  // --- Chave upstream (OpenCode Zen/Go) ---
  if (needsKey) {
    const provider = await select({
      message: "Qual provedor de chave você quer configurar?",
      options: [
        { value: "zen", label: "OpenCode Zen (recomendado)", hint: "https://opencode.ai/zen" },
        { value: "go", label: "OpenCode Go", hint: "https://opencode.ai/zen/go" },
      ],
      initialValue: "zen",
    })
    if (isCancel(provider)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }

    const keyUrl = provider === "go" ? "https://opencode.ai/zen/go" : "https://opencode.ai/zen"
    note(
      [
        "1) Abrir site do OpenCode para pegar a chave.",
        "2) Copiar a chave.",
        "3) Colar aqui embaixo.",
        "",
        `URL: ${keyUrl}`,
      ].join("\n"),
      "Chave OpenCode (API upstream)",
    )

    const shouldOpen = await confirm({ message: "Abrir navegador para pegar a chave?", initialValue: true })
    if (isCancel(shouldOpen)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
    if (shouldOpen) {
      const { spawn } = await import("node:child_process")
      const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open"
      const args = process.platform === "win32" ? ["/c", "start", "", keyUrl] : [keyUrl]
      await new Promise<void>((resolve) => {
        const child = spawn(cmd, args, { stdio: "ignore", detached: true })
        child.on("error", () => resolve())
        child.unref()
        resolve()
      })
      log.info(`Navegador solicitado: ${keyUrl}`)
    } else {
      log.info(`Abra manualmente: ${keyUrl}`)
    }

    const key = await password({
      message: `Cole a chave ${String(provider).toUpperCase()} do OpenCode`,
      validate(value) {
        if (!value?.trim()) return "Cole a chave (não pode ficar vazia)"
        if (value.trim().length < 10) return "Chave muito curta"
      },
    })
    if (isCancel(key)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }

    const s = spinner()
    s.start("Salvando chave no config do 2API...")
    const dir = serviceDir()
    const file = path.join(dir, "config.json")
    const cfg = JSON.parse(readFileSync(file, "utf8")) as Config & Record<string, unknown>
    const field = provider === "zen" ? "zen_keys" : "go_keys"
    const prev = Array.isArray(cfg[field]) ? (cfg[field] as unknown[]) : []
    const filtered = prev.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    const trimmed = String(key).trim()
    const next = filtered.includes(trimmed) ? filtered : [...filtered, trimmed]
    cfg[field] = next
    cfg.anonymous = false
    writeJsonAtomic(file, cfg)
    s.stop(`Chave ${String(provider).toUpperCase()} salva (anonymous=false).`)
  } else {
    log.success("Chave upstream já configurada.")
  }

  // --- Usuário + senha do WebUI ---
  if (needsPassword) {
    note(
      [
        "Configure o acesso do WebUI local do 2API.",
        "Usuário + senha serão salvos no config do 2API.",
      ].join("\n"),
      "WebUI (usuário e senha)",
    )
    const username = await text({
      message: "Usuário do WebUI",
      placeholder: "admin",
      defaultValue: "admin",
      validate(value) {
        if (!value?.trim()) return "Usuário não pode ficar vazio"
      },
    })
    if (isCancel(username)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }

    const pw = await password({
      message: "Senha do WebUI (mín. 10 caracteres)",
      validate(value) {
        if (!value || value.length < 10) return "A senha deve ter pelo menos 10 caracteres"
      },
    })
    if (isCancel(pw)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
    const pw2 = await password({
      message: "Confirme a senha do WebUI",
      validate(value) {
        if (value !== pw) return "As senhas não coincidem"
      },
    })
    if (isCancel(pw2)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }

    const s = spinner()
    s.start("Salvando usuário/senha do WebUI...")
    const dir = serviceDir()
    const file = path.join(dir, "config.json")
    const cfg = JSON.parse(readFileSync(file, "utf8")) as Config & Record<string, unknown>
    const webui = ((cfg.webui ?? {}) as Record<string, unknown>)
    webui.username = String(username).trim() || "admin"
    webui.password = String(pw)
    delete webui.password_hash
    cfg.webui = webui as any
    writeJsonAtomic(file, cfg)
    knownWebuiPassword = String(pw)
    s.stop("Usuário/senha do WebUI salvos.")
  } else {
    const change = await confirm({ message: "Senha do WebUI já configurada. Deseja alterar agora?", initialValue: false })
    if (isCancel(change)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
    if (change) {
      const username = await text({
        message: "Usuário do WebUI",
        placeholder: "admin",
        defaultValue: "admin",
        validate(value) {
          if (!value?.trim()) return "Usuário não pode ficar vazio"
        },
      })
      if (isCancel(username)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
      const pw = await password({
        message: "Nova senha do WebUI (mín. 10 caracteres)",
        validate(value) {
          if (!value || value.length < 10) return "A senha deve ter pelo menos 10 caracteres"
        },
      })
      if (isCancel(pw)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
      const pw2 = await password({ message: "Confirme a senha do WebUI", validate(value) { if (value !== pw) return "As senhas não coincidem" } })
      if (isCancel(pw2)) { cancel("Configuração cancelada"); return { ok: false as const, cancelled: true as const } }
      const dir = serviceDir()
      const file = path.join(dir, "config.json")
      const cfg = JSON.parse(readFileSync(file, "utf8")) as Config & Record<string, unknown>
      const webui = ((cfg.webui ?? {}) as Record<string, unknown>)
      webui.username = String(username).trim() || "admin"
      webui.password = String(pw)
      delete webui.password_hash
      cfg.webui = webui as any
      writeJsonAtomic(file, cfg)
      knownWebuiPassword = String(pw)
      log.success("Usuário/senha do WebUI atualizados.")
    }
  }

  // --- Aplicar / reiniciar / sincronizar config Makai ---
  const s2 = spinner()
  s2.start("Reiniciando 2API e sincronizando config do Makai...")
  try {
    // Garante WARP habilitado no setup (melhor rotação/saída quando suportado).
    const cfgFile = path.join(serviceDir(), "config.json")
    if (existsSync(cfgFile)) {
      const cfgNow = JSON.parse(readFileSync(cfgFile, "utf8")) as Config & Record<string, unknown>
      const warpNow = ((cfgNow as any).warp ?? {}) as Record<string, unknown>
      if (warpNow.enabled !== true) {
        ;(cfgNow as any).warp = { ...warpNow, enabled: true, pool_size: warpNow.pool_size ?? 2, stack: warpNow.stack ?? "ipv6" }
        writeJsonAtomic(cfgFile, cfgNow)
      }
    }
    await ensureOpenCode2ApiForChat({ forceRestart: true })
  } catch (e) {
    s2.stop("2API reiniciado com aviso (verifique logs).")
    log.warn(String(e instanceof Error ? e.message : e))
  }
  const after = openCode2ApiSetupState()
  const diag = await diagnoseOpenCode2Api().catch(() => undefined)
  s2.stop("Configuração aplicada.")

  note(
    [
      `2API config: ${after.configFile}`,
      `Makai config dir: ${after.configDir}`,
      `Provider local: http://${after.apiListen}/v1`,
      `WebUI: http://${after.webuiListen}`,
      `Upstream key: ${after.hasUpstream ? "configurada" : "NÃO configurada"}`,
      `Anonymous: ${after.anonymous ? "sim (não recomendado)" : "não"}`,
      `Gateway: ${diag?.running ? "rodando" : "não detectado"}`,
      `Modelos detectados: ${diag?.models ?? 0}`,
    ].join("\n"),
    "Resumo",
  )

  outro("2API configurado. Abra o Makai normalmente.")
  return { ok: true as const, skipped: false as const, diagnosis: diag }
}
