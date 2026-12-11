// Native client for the OpenCode2API admin API (the WebUI listener).
//
// The Renderer never touches this module: the CLI and the Electron main process
// call it, so the session cookie and CSRF token stay out of the UI. The admin
// session is cached (0600) only so repeated calls do not need the password
// again; every request still authenticates against the gateway.

import { chmodSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"
import path from "node:path"
import { serviceDir } from "./opencode2api"

type Json = Record<string, any>

interface CachedSession {
  base: string
  username: string
  cookie: string
  csrf: string
  expiresAt: number
}

export interface AdminOptions {
  /** WebUI password, used only to log in when there is no live cached session. */
  password?: string
  username?: string
  timeoutMs?: number
}

export interface AdminResult {
  ok: true
  base: string
  username: string
  [key: string]: unknown
}

export class AdminError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

function readJson(file: string): Json | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Json
  } catch {
    return undefined
  }
}

function sessionFile() {
  return path.join(serviceDir(), "admin-session.json")
}

function resolveBase(dir: string) {
  const info = readJson(path.join(dir, "connection.json"))
  if (typeof info?.webui === "string" && info.webui) return info.webui.replace(/\/+$/, "")
  const cfg = readJson(path.join(dir, "config.json"))
  const listen = typeof cfg?.webui?.listen === "string" ? cfg.webui.listen : "127.0.0.1:9091"
  return `http://${listen}`
}

function resolveUsername(dir: string, override?: string) {
  if (override) return override
  const cfg = readJson(path.join(dir, "config.json"))
  const info = readJson(path.join(dir, "connection.json"))
  return cfg?.webui?.username ?? info?.webui_user ?? "admin"
}

// The plaintext password exists only while the gateway has not hashed it yet, or
// in connection.json when this machine generated it. A password changed in the
// WebUI is not recoverable; pass it explicitly or set it again from the CLI.
function resolvePassword(dir: string, override?: string) {
  if (override) return override
  if (process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD) return process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD
  const cfg = readJson(path.join(dir, "config.json"))
  if (typeof cfg?.webui?.password === "string" && cfg.webui.password) return cfg.webui.password as string
  const info = readJson(path.join(dir, "connection.json"))
  const hash = cfg?.webui?.password_hash
  if (info?.webui_password && (!info?.webui_password_hash || info.webui_password_hash === hash)) {
    return info.webui_password as string
  }
  return undefined
}

function readSession(dir: string): CachedSession | undefined {
  const raw = readJson(sessionFile())
  if (!raw) return undefined
  if (
    typeof raw.base !== "string" ||
    typeof raw.cookie !== "string" ||
    typeof raw.csrf !== "string" ||
    typeof raw.expiresAt !== "number"
  )
    return undefined
  return raw as CachedSession
}

function writeSession(dir: string, session: CachedSession) {
  mkdirSync(dir, { recursive: true })
  const file = sessionFile()
  writeFileSync(file, JSON.stringify(session, null, 2) + "\n", "utf8")
  try {
    chmodSync(file, 0o600)
  } catch {}
}

function clearSession() {
  try {
    unlinkSync(sessionFile())
  } catch {}
}

function firstCookie(response: Response) {
  const cookies = (response.headers as any).getSetCookie?.() as string[] | undefined
  const raw = cookies?.[0] ?? response.headers.get("set-cookie") ?? ""
  const pair = raw.split(";", 1)[0]?.trim()
  return pair || undefined
}

function timeoutMs(opts: AdminOptions) {
  return opts.timeoutMs ?? 5000
}

function origin(base: string) {
  try {
    const url = new URL(base)
    return `${url.protocol}//${url.host}`
  } catch {
    return base
  }
}

async function readText(response: Response) {
  try {
    return await response.text()
  } catch {
    return ""
  }
}

function parse(text: string): Json | undefined {
  try {
    return JSON.parse(text) as Json
  } catch {
    return undefined
  }
}

function failure(response: Response, text: string): AdminError {
  const body = parse(text)
  const code = typeof body?.error?.code === "string" ? body.error.code : `http_${response.status}`
  const message = typeof body?.error?.message === "string" ? body.error.message : text || response.statusText
  return new AdminError(message, code, response.status)
}

async function login(base: string, username: string, password: string, ms: number): Promise<CachedSession> {
  const response = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", origin: origin(base) },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(ms),
  })
  const text = await readText(response)
  if (!response.ok) throw failure(response, text)
  const body = parse(text)
  const cookie = firstCookie(response)
  if (!cookie) throw new AdminError("admin login returned no session cookie", "no_cookie")
  const expiresAt = typeof body?.expires_at === "string" ? Date.parse(body.expires_at) : Number.NaN
  return {
    base,
    username: typeof body?.username === "string" ? body.username : username,
    cookie,
    csrf: typeof body?.csrf_token === "string" ? body.csrf_token : "",
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 10 * 60 * 1000,
  }
}

async function send(session: CachedSession, method: string, pathname: string, body: unknown, ms: number) {
  const headers: Record<string, string> = { accept: "application/json", origin: origin(session.base) }
  if (session.cookie) headers.cookie = session.cookie
  if (method !== "GET") {
    headers["content-type"] = "application/json"
    if (session.csrf) headers["x-csrf-token"] = session.csrf
  }
  const response = await fetch(session.base + pathname, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  })
  const text = await readText(response)
  if (!response.ok) throw failure(response, text)
  if (response.status === 204 || text.trim() === "") return undefined as any
  return parse(text) ?? text
}

function isAuthError(error: unknown) {
  return error instanceof AdminError && (error.status === 401 || error.status === 403 || error.code === "authentication_required")
}

async function withSession<T>(opts: AdminOptions, run: (session: CachedSession) => Promise<T>): Promise<T> {
  const dir = serviceDir()
  const base = resolveBase(dir)
  const ms = timeoutMs(opts)
  const cached = readSession(dir)
  if (cached && cached.base === base && cached.expiresAt > Date.now() + 5_000) {
    try {
      return await run(cached)
    } catch (error) {
      if (!isAuthError(error)) throw error
    }
  }
  clearSession()
  const password = resolvePassword(dir, opts.password)
  if (!password) {
    throw new AdminError(
      "admin credentials unavailable: run 'makai opencode2api password --set <senha>' or pass --password",
      "credentials_unavailable",
    )
  }
  const session = await login(base, resolveUsername(dir, opts.username), password, ms)
  writeSession(dir, session)
  return await run(session)
}


export function adminLogin(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    base: session.base,
    username: session.username,
    expiresAt: session.expiresAt,
  }))
}

export function adminLogout(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => {
    try {
      await send(session, "POST", "/api/auth/logout", undefined, timeoutMs(opts))
    } finally {
      clearSession()
    }
    return { ok: true as const }
  })
}

export function adminReload(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(session, "POST", "/api/config/reload", undefined, timeoutMs(opts)),
  }))
}

export function adminProxyCheck(opts: AdminOptions & { url?: string } = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(
      session,
      "POST",
      "/api/proxies/check",
      opts.url ? { value: opts.url } : {},
      timeoutMs(opts),
    ),
  }))
}

export interface LogsOptions extends AdminOptions {
  after?: number | string
  limit?: number | string
}

function logsQuery(opts: LogsOptions) {
  const params = new URLSearchParams()
  if (opts.after !== undefined && opts.after !== "") params.set("after", String(opts.after))
  if (opts.limit !== undefined && opts.limit !== "") params.set("limit", String(opts.limit))
  const query = params.toString()
  return query ? `?${query}` : ""
}

export function adminLogs(opts: LogsOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    base: session.base,
    logs: await send(session, "GET", "/api/logs" + logsQuery(opts), undefined, timeoutMs(opts)),
  }))
}

function countKeys(config: Json | undefined, field: string) {
  const value = config?.[field]
  return Array.isArray(value) ? value.length : 0
}

// One call for the Settings panel. Every field is already masked by the admin
// API; the CLI still strips anything that looks like a secret before the
// Renderer sees it.
export function adminSnapshot(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => {
    const ms = timeoutMs(opts)
    const [config, monitor, rotation, quotas, apiKeys, availability, logs] = await Promise.all([
      send(session, "GET", "/api/config", undefined, ms),
      send(session, "GET", "/api/monitor", undefined, ms),
      send(session, "GET", "/api/rotation", undefined, ms),
      send(session, "GET", "/api/model-quotas", undefined, ms),
      send(session, "GET", "/api/api-keys", undefined, ms),
      send(session, "GET", "/api/models/availability", undefined, ms),
      send(session, "GET", "/api/logs?limit=100", undefined, ms),
    ])
    return redact({
      ok: true as const,
      base: session.base,
      username: session.username,
      config,
      monitor,
      rotation,
      quotas,
      apiKeys,
      availability,
      logs,
      counts: {
        serverKeys: countKeys(config, "server_keys"),
        zenKeys: countKeys(config, "zen_keys"),
        goKeys: countKeys(config, "go_keys"),
        proxies: countKeys(config, "proxies"),
      },
    })
  })
}

export function adminMonitor(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({ ok: true as const, monitor: await send(session, "GET", "/api/monitor", undefined, timeoutMs(opts)) }))
}

export function adminConfig(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({ ok: true as const, config: await send(session, "GET", "/api/config", undefined, timeoutMs(opts)) }))
}

export function adminQuotas(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({ ok: true as const, quotas: await send(session, "GET", "/api/model-quotas", undefined, timeoutMs(opts)) }))
}

export function adminRotation(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({ ok: true as const, rotation: await send(session, "GET", "/api/rotation", undefined, timeoutMs(opts)) }))
}

export function adminKeys(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({ ok: true as const, apiKeys: await send(session, "GET", "/api/api-keys", undefined, timeoutMs(opts)) }))
}

// --- Mutations -------------------------------------------------------------
//
// Every write goes through `send`, which adds the CSRF header and the same
// `Origin` as the login, so the upstream `csrf` middleware accepts it. PUT
// /api/config is a full replacement: the caller must echo the masked IDs from a
// fresh GET so unresolved secrets are preserved (the upstream resolves `{id}`
// against the live values and rejects unknown ones).

export function adminPutConfig(opts: AdminOptions & { update: Json }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(session, "PUT", "/api/config", opts.update, timeoutMs(opts)),
  }))
}

export function adminReveal(opts: AdminOptions & { revealPassword: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    secrets: await send(session, "POST", "/api/config/reveal", { password: opts.revealPassword }, timeoutMs(opts)),
  }))
}

export function adminAccount(
  opts: AdminOptions & { account: { current_password: string; username?: string; new_password?: string } },
) {
  return withSession(opts, async (session) => {
    const result = await send(session, "PUT", "/api/account", opts.account, timeoutMs(opts))
    // A successful account change drops every session, including ours.
    clearSession()
    return { ok: true as const, result }
  })
}

export function adminKeysCreate(opts: AdminOptions & { name?: string; value?: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(session, "POST", "/api/api-keys", { name: opts.name ?? "", value: opts.value ?? "" }, timeoutMs(opts)),
  }))
}

export function adminKeysUpdate(opts: AdminOptions & { id: string; name?: string; enabled?: boolean }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(
      session,
      "PATCH",
      `/api/api-keys/${encodeURIComponent(opts.id)}`,
      { ...(opts.name !== undefined ? { name: opts.name } : {}), ...(opts.enabled !== undefined ? { enabled: opts.enabled } : {}) },
      timeoutMs(opts),
    ),
  }))
}

export function adminKeysDelete(opts: AdminOptions & { id: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(session, "DELETE", `/api/api-keys/${encodeURIComponent(opts.id)}`, undefined, timeoutMs(opts)),
  }))
}

export function adminRotationSave(opts: AdminOptions & { rotation: Json }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    rotation: await send(session, "PUT", "/api/rotation", opts.rotation, timeoutMs(opts)),
  }))
}

export function adminRotationSelect(opts: AdminOptions & { group: string; model: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    rotation: await send(session, "POST", "/api/rotation/current", { group: opts.group, model: opts.model }, timeoutMs(opts)),
  }))
}

export function adminAvailability(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    availability: await send(session, "GET", "/api/models/availability", undefined, timeoutMs(opts)),
  }))
}

export function adminModelsProbe(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    availability: await send(session, "POST", "/api/models/probe", undefined, timeoutMs(opts)),
  }))
}

export function adminModelsRestore(opts: AdminOptions & { model: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    availability: await send(session, "POST", "/api/models/restore", { model: opts.model }, timeoutMs(opts)),
  }))
}

export function adminModelsManual(opts: AdminOptions & { model: string; manual: boolean }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    availability: await send(session, "POST", "/api/models/manual", { model: opts.model, manual: opts.manual }, timeoutMs(opts)),
  }))
}

type OAuthPlan = "zen" | "go"

export function adminOAuthStatus(opts: AdminOptions & { plan: OAuthPlan }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    oauth: await send(session, "GET", `/api/${opts.plan}/auth`, undefined, timeoutMs(opts)),
  }))
}

export function adminOAuthStart(opts: AdminOptions & { plan: OAuthPlan; acknowledgePayg?: boolean }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    oauth: await send(
      session,
      "POST",
      `/api/${opts.plan}/auth/start`,
      opts.plan === "zen" ? { acknowledge_payg: opts.acknowledgePayg === true } : {},
      timeoutMs(opts),
    ),
  }))
}

export function adminOAuthPoll(opts: AdminOptions & { plan: OAuthPlan; id: string; organizationID?: string }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    oauth: await send(
      session,
      "POST",
      `/api/${opts.plan}/auth/poll`,
      { id: opts.id, ...(opts.organizationID ? { organization_id: opts.organizationID } : {}) },
      timeoutMs(opts),
    ),
  }))
}

export function adminOAuthCancel(opts: AdminOptions & { plan: OAuthPlan }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    oauth: await send(session, "DELETE", `/api/${opts.plan}/auth`, undefined, timeoutMs(opts)),
  }))
}

export function adminOAuthDisconnect(opts: AdminOptions & { plan: OAuthPlan }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    oauth: await send(session, "DELETE", `/api/${opts.plan}/connection`, undefined, timeoutMs(opts)),
  }))
}

export function adminAuthSession(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    session: await send(session, "GET", "/api/auth/session", undefined, timeoutMs(opts)),
  }))
}

export function adminDebugModels(opts: AdminOptions = {}) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    models: await send(session, "GET", "/api/debug/models", undefined, timeoutMs(opts)),
  }))
}

/** Consome quota real e aparece nas métricas do gateway — usar só com confirmação explícita. */
export function adminDebugInference(opts: AdminOptions & { body: Json }) {
  return withSession(opts, async (session) => ({
    ok: true as const,
    result: await send(session, "POST", "/api/debug/inference", opts.body, timeoutMs(opts)),
  }))
}

const SECRET_FIELD = /pass(word)?|secret|token|authorization|cookie|x-csrf/i

// Defensive copy: the gateway masks secrets, but a field added upstream must not
// leak to the Renderer by accident.
function redact<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1)) as unknown as T
  const out: Json = {}
  for (const [key, inner] of Object.entries(value as Json)) {
    if (SECRET_FIELD.test(key) && typeof inner === "string" && inner) out[key] = "••••••"
    else out[key] = redact(inner, depth + 1)
  }
  return out as T
}

export function adminHome() {
  return serviceDir()
}

// Kept for callers that want the resolved URL without logging in.
export function adminBase() {
  return resolveBase(serviceDir())
}
