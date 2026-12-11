import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// The module resolves serviceDir() at call time, so each test points
// MAKAICODE_OPENCODE2API_HOME at its own temp dir before importing.
async function load() {
  return import("../src/opencode2api-admin")
}

type Call = { method: string; url: string; headers: Record<string, string>; body?: string }

let dir: string
let calls: Call[]
let responder: (call: Call) => Response
const originalFetch = globalThis.fetch
const originalHome = process.env.MAKAICODE_OPENCODE2API_HOME
const originalPassword = process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
  })
}

function seed() {
  writeFileSync(
    join(dir, "connection.json"),
    JSON.stringify({ webui: "http://127.0.0.1:9091", webui_user: "admin", webui_password: "secret123456" }),
  )
  writeFileSync(join(dir, "config.json"), JSON.stringify({ webui: { username: "admin" } }))
}

function login(): Response {
  return json(
    { username: "admin", csrf_token: "csrf-token", expires_at: new Date(Date.now() + 3_600_000).toISOString() },
    { headers: { "set-cookie": "opencode2api_session=abc123; HttpOnly; SameSite=Strict" } },
  )
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "2api-admin-"))
  calls = []
  process.env.MAKAICODE_OPENCODE2API_HOME = dir
  delete process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD
  seed()
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    const method = (init?.method ?? "GET").toUpperCase()
    const headers = Object.fromEntries(new Headers(init?.headers).entries())
    const body = typeof init?.body === "string" ? init.body : undefined
    const call = { method, url, headers, body }
    calls.push(call)
    if (url.endsWith("/api/auth/login")) return login()
    return responder(call)
  }) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalHome === undefined) delete process.env.MAKAICODE_OPENCODE2API_HOME
  else process.env.MAKAICODE_OPENCODE2API_HOME = originalHome
  if (originalPassword === undefined) delete process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD
  else process.env.MAKAICODE_OPENCODE2API_ADMIN_PASSWORD = originalPassword
  rmSync(dir, { recursive: true, force: true })
})

describe("opencode2api admin client", () => {
  test("snapshot logs in, then reads masked state and never leaks the password", async () => {
    responder = (call) => {
      if (call.url.endsWith("/api/config"))
        return json({ server_keys: [{ id: "a", display: "makai-••••" }], zen_keys: [], go_keys: [], proxies: [] })
      if (call.url.endsWith("/api/monitor")) return json({ metrics: { requests: 1 } })
      if (call.url.endsWith("/api/rotation")) return json({ groups: [] })
      if (call.url.endsWith("/api/model-quotas")) return json({ models: [] })
      if (call.url.endsWith("/api/api-keys")) return json({ keys: [] })
      if (call.url.endsWith("/api/models/availability")) return json({ models: [] })
      if (call.url.includes("/api/logs")) return json({ events: [], gap: false })
      throw new Error("unexpected " + call.url)
    }
    const { adminSnapshot } = await load()
    const snapshot = (await adminSnapshot()) as any

    expect(snapshot.ok).toBe(true)
    expect(snapshot.base).toBe("http://127.0.0.1:9091")
    expect(snapshot.counts.serverKeys).toBe(1)
    expect(JSON.stringify(snapshot)).not.toContain("secret123456")

    const loginCall = calls.find((call) => call.url.endsWith("/api/auth/login"))!
    expect(JSON.parse(loginCall.body!)).toEqual({ username: "admin", password: "secret123456" })

    const reads = calls.filter((call) => call.method === "GET" && !call.url.endsWith("/api/auth/login"))
    expect(reads.length).toBe(7)
    for (const call of reads) {
      expect(call.headers.cookie).toContain("opencode2api_session=abc123")
      expect(call.headers.origin).toBe("http://127.0.0.1:9091")
    }
  })

  test("writes carry the CSRF header, cookie and matching Origin", async () => {
    responder = (call) => {
      if (call.url.endsWith("/api/config") && call.method === "PUT")
        return json({ result: { changed: true }, config: { listen: "127.0.0.1:9090" } })
      throw new Error("unexpected " + call.method + " " + call.url)
    }
    const { adminPutConfig } = await load()
    const update = { listen: "127.0.0.1:9090", server_keys: [{ id: "a" }] }
    const result = (await adminPutConfig({ update })) as any

    expect(result.ok).toBe(true)
    const put = calls.find((call) => call.method === "PUT")!
    expect(put.url).toBe("http://127.0.0.1:9091/api/config")
    expect(put.headers["x-csrf-token"]).toBe("csrf-token")
    expect(put.headers.origin).toBe("http://127.0.0.1:9091")
    expect(put.headers.cookie).toContain("opencode2api_session=abc123")
    expect(JSON.parse(put.body!)).toEqual(update)
  })

  test("api-keys CRUD targets the right verbs and paths", async () => {
    responder = (call) => {
      if (call.url.endsWith("/api/api-keys") && call.method === "POST")
        return json({ key: "sk-local-abc", keys: [{ id: "a", enabled: true }] }, { status: 201 })
      if (call.url.endsWith("/api/api-keys/fp1") && call.method === "PATCH") return json({ keys: [] })
      if (call.url.endsWith("/api/api-keys/fp1") && call.method === "DELETE") return json({ keys: [] })
      throw new Error("unexpected " + call.method + " " + call.url)
    }
    const { adminKeysCreate, adminKeysUpdate, adminKeysDelete } = await load()
    await adminKeysCreate({ name: "ci" })
    await adminKeysUpdate({ id: "fp1", name: "renamed", enabled: false })
    await adminKeysDelete({ id: "fp1" })

    const create = calls.find((call) => call.method === "POST" && call.url.endsWith("/api/api-keys"))!
    expect(JSON.parse(create.body!)).toEqual({ name: "ci", value: "" })
    const patch = calls.find((call) => call.method === "PATCH")!
    expect(JSON.parse(patch.body!)).toEqual({ name: "renamed", enabled: false })
    expect(calls.some((call) => call.method === "DELETE" && call.url.endsWith("/api/api-keys/fp1"))).toBe(true)
  })

  test("rotation select and models actions hit the documented routes", async () => {
    responder = (call) => {
      if (call.url.endsWith("/api/rotation/current")) return json({ groups: [] })
      if (call.url.endsWith("/api/models/restore")) return json({ models: [] })
      if (call.url.endsWith("/api/models/manual")) return json({ models: [] })
      if (call.url.endsWith("/api/models/probe")) return json({ models: [] })
      if (call.url.endsWith("/api/models/availability")) return json({ models: [] })
      throw new Error("unexpected " + call.method + " " + call.url)
    }
    const { adminRotationSelect, adminModelsRestore, adminModelsManual, adminModelsProbe, adminAvailability } = await load()
    await adminRotationSelect({ group: "sota", model: "m1" })
    await adminModelsRestore({ model: "m1" })
    await adminModelsManual({ model: "m1", manual: true })
    await adminModelsProbe()
    await adminAvailability()

    expect(JSON.parse(calls.find((call) => call.url.endsWith("/api/rotation/current"))!.body!)).toEqual({
      group: "sota",
      model: "m1",
    })
    expect(JSON.parse(calls.find((call) => call.url.endsWith("/api/models/manual"))!.body!)).toEqual({
      model: "m1",
      manual: true,
    })
    expect(calls.some((call) => call.method === "POST" && call.url.endsWith("/api/models/probe"))).toBe(true)
  })

  test("upstream errors become AdminError with code and status", async () => {
    responder = () =>
      new Response(JSON.stringify({ error: { code: "configuration_rejected", message: "bad config" } }), {
        status: 400,
        headers: { "content-type": "application/json" },
      })
    const { adminPutConfig, AdminError } = await load()
    let caught: unknown
    try {
      await adminPutConfig({ update: { listen: "x" } })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AdminError)
    expect((caught as any).code).toBe("configuration_rejected")
    expect((caught as any).status).toBe(400)
  })
})
