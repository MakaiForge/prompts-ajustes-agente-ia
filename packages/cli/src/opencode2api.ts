import { spawn } from "node:child_process"
import {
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
import { randomBytes } from "node:crypto"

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

function findBin() {
  for (const c of candidates()) { try { if (existsSync(c)) return c } catch {} }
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
function writePid(pid: number) { try { mkdirSync(serviceDir(), { recursive: true }); writeFileSync(pidFile(), String(pid) + "\n", "utf8") } catch {} }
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
  const listen = parseListen(cfg.listen, { host: "127.0.0.1", port: 8080 })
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

  // merge into global config (jsonc-safe best effort)
  for (const name of ["opencode.jsonc", "opencode.json"]) {
    const file = path.join(configHomeDir(), name)
    if (!existsSync(file)) continue
    try {
      const raw = readFileSync(file, "utf8")
      const parsed = JSON.parse(stripJsonc(raw))
      parsed.provider = parsed.provider && typeof parsed.provider === "object" ? parsed.provider : {}
      const prev = parsed.provider.opencode2api
      const prevModels = prev?.models && typeof prev.models === "object" ? prev.models : {}
      // /v1/models is the gateway's source of truth: when it answers, stale entries are dropped instead of merged
      // forever, otherwise models removed upstream stay selectable and fail only at inference time.
      const mergedModels = Object.keys(models).length ? models : prevModels
      parsed.provider.opencode2api = {
        ...(prev && typeof prev === "object" ? prev : {}),
        ...snippet.provider.opencode2api,
        models: Object.keys(mergedModels).length ? mergedModels : (prevModels ?? {}),
      }
      // native shape (fork config)
      parsed.providers = parsed.providers && typeof parsed.providers === "object" ? parsed.providers : {}
      const prevN = (parsed.providers as any).opencode2api
      const prevNModels = prevN?.models && typeof prevN.models === "object" ? prevN.models : {}
      const mergedNModels = Object.keys(models).length ? models : prevNModels
      ;(parsed.providers as any).opencode2api = {
        ...(prevN && typeof prevN === "object" ? prevN : {}),
        ...native,
        models: Object.keys(mergedNModels).length ? mergedNModels : (prevNModels ?? {}),
      }
      // A default pointing at a model the gateway no longer exposes fails on every new session: move it to a live one.
      const live = Object.keys(mergedModels)
      if (live.length && typeof parsed.model === "string" && parsed.model.startsWith("opencode2api/")) {
        const id = parsed.model.slice("opencode2api/".length)
        if (!mergedModels[id]) parsed.model = `opencode2api/${live[0]}`
      }
      // preserve JSONC by only writing when original was plain JSON; for JSONC write a companion file and a .json merge copy
      if (name.endsWith(".jsonc")) {
        const companion = path.join(configHomeDir(), "opencode2api.provider.json")
        writeFileSync(companion, JSON.stringify({ ...snippet, providers: { opencode2api: native } }, null, 2) + "\n", "utf8")
        // also try to update if the file is parseable as strict JSON (no comments)
        if (!/\/\/|\/\*/.test(raw)) {
          writeFileSync(file, JSON.stringify(parsed, null, 2) + "\n", "utf8")
        } else if (!raw.includes('"opencode2api"')) {
          // best-effort text merge for JSONC: insert provider block
          let next = raw
          if (/"provider"\s*:\s*\{\s*\}/.test(next)) {
            next = next.replace(/"provider"\s*:\s*\{\s*\}/, `"provider": {\n    "opencode2api": ${JSON.stringify(snippet.provider.opencode2api, null, 6).split("\n").map((l,i)=>i===0?l:"    "+l).join("\n")}\n  }`)
          } else if (/"provider"\s*:\s*\{/.test(next)) {
            next = next.replace(/"provider"\s*:\s*\{/, `"provider": {\n    "opencode2api": ${JSON.stringify(snippet.provider.opencode2api, null, 6).split("\n").map((l,i)=>i===0?l:"    "+l).join("\n")},`)
          }
          if (next !== raw) writeFileSync(file, next, "utf8")
        }
      } else {
        writeFileSync(file, JSON.stringify(parsed, null, 2) + "\n", "utf8")
      }
    } catch {}
  }

  // if no config file exists at all, create a minimal json one
  const json = path.join(configHomeDir(), "opencode.json")
  const jsonc = path.join(configHomeDir(), "opencode.jsonc")
  if (!existsSync(json) && !existsSync(jsonc)) {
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
    const listen = parseListen(cfg.listen, { host: "127.0.0.1", port: 8080 })
    const webui = parseListen(cfg.webui?.listen, { host: "127.0.0.1", port: 8081 })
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
  if (!cfg.listen) { cfg.listen = "127.0.0.1:8080"; changed = true }
  if (!Array.isArray(cfg.server_keys) || cfg.server_keys.length === 0) { cfg.server_keys = [`makai-${randomBytes(12).toString("hex")}`]; changed = true }
  const webui = (cfg.webui ?? {}) as NonNullable<Config["webui"]>
  if (webui.enabled === undefined) { webui.enabled = true; changed = true }
  if (!webui.listen) { webui.listen = "127.0.0.1:8081"; changed = true }
  if (!webui.username) { webui.username = "admin"; changed = true }
  let generatedPassword: string | undefined
  if (!webui.password && !webui.password_hash) { webui.password = randomBytes(12).toString("base64url"); generatedPassword = webui.password; changed = true }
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
  // opencode2api >= 1.5.2 refuses to start without an upstream: the anonymous free tier needs no key.
  if (cfg.anonymous === undefined) { cfg.anonymous = true; changed = true }
  const upstream = (cfg.upstream ?? {}) as Record<string, string>
  if (!upstream.zen) { upstream.zen = "https://opencode.ai/zen"; changed = true }
  if (!upstream.go) { upstream.go = "https://opencode.ai/zen/go"; changed = true }
  if (!upstream.anonymous) { upstream.anonymous = "https://opencode.ai/inference"; changed = true }
  cfg.upstream = upstream
  if (changed) writeJsonAtomic(file, cfg)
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

  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 8080 })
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

export async function ensureOpenCode2ApiBackground() {
  if (process.env.MAKAICODE_OPENCODE2API_DISABLE === "1" || process.env.OPENCODE2API_DISABLE === "1") return
  const bin = findBin()
  if (!bin) return
  const dir = serviceDir()
  const { file, cfg } = ensureConfig(dir)
  const addr = parseListen(cfg.listen, { host: "127.0.0.1", port: 8080 })

  if (!(await listening(addr.host, addr.port))) {
    const pid = readPid()
    if (pid && pidAlive(pid)) {
      await waitForListen(addr.host, addr.port, 8, 150)
    } else {
      if (pid) clearPid()
      const out = openSync(path.join(dir, "opencode2api.out.log"), "a")
      const err = openSync(path.join(dir, "opencode2api.err.log"), "a")
      const child = spawn(bin, ["-config", file], {
        cwd: path.dirname(bin),
        detached: true,
        stdio: ["ignore", out, err],
        windowsHide: true,
        env: process.env,
      })
      child.on("error", () => clearPid())
      child.unref()
      if (child.pid) writePid(child.pid)
      try { closeSync(out) } catch {}
      try { closeSync(err) } catch {}
      await waitForListen(addr.host, addr.port, 20, 150)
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
      process.stderr.write(`[makai] opencode2api running at ${info.api} (webui ${cfg.webui?.listen ?? "disabled"})\n`)
      if (auth === "unauthorized") {
        process.stderr.write(
          `[makai] opencode2api at ${addr.host}:${addr.port} rejected the configured server key: another instance with a different config is probably owning the port (this config: ${file})\n`,
        )
      }
    } else {
      process.stderr.write(`[makai] opencode2api not reachable at ${addr.host}:${addr.port}\n`)
    }
  } catch {}
}
