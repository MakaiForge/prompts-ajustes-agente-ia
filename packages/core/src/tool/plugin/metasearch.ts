export * as MetasearchTool from "./metasearch.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "metasearch"

// Public 4get instances tried in order when no base URL is configured. Self-hosting 4get
// (PHP) does not work on first boot across Linux/Windows, so the tool probes these instead.
// Override with MAKAICODE_FOURGET_BASE_URL / FOURGET_BASE_URL (a single URL) to pin one.
export const DEFAULT_INSTANCES = [
  "https://4get.nookito.net",
  "https://4get.ca",
] as const

const KINDS = ["web", "images", "news"] as const
const ENGINES = [
  "ddg", "brave", "mullvad_brave", "yandex", "google", "google_cse", "mullvad_google",
  "startpage", "qwant", "ghostery", "yep", "greppr", "crowdview", "mwmbl", "mojeek",
  "baidu", "coccoc", "solofield", "marginalia", "wiby", "curlie",
] as const

export const Input = Schema.Struct({
  query: Schema.optional(Schema.String).annotate({ description: "Search query. Required unless pageToken is given." }),
  kind: Schema.optional(Schema.Literals(KINDS)).annotate({ description: "web (default), images or news." }),
  pageToken: Schema.optional(Schema.String).annotate({ description: "npt token from a previous search, for pagination." }),
  engine: Schema.optional(Schema.Literals(ENGINES)).annotate({ description: "4get scraper/engine to use." }),
  extendedSearch: Schema.optional(Schema.Boolean).annotate({ description: "Extended search (web only)." }),
  baseUrl: Schema.optional(Schema.String).annotate({ description: "4get instance base URL (overrides FOURGET_BASE_URL). Default http://127.0.0.1:8087." }),
  pass: Schema.optional(Schema.String).annotate({ description: "4get 'pass' token, if the instance requires one (overrides FOURGET_PASS)." }),
  extraParams: Schema.optional(Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Number, Schema.Boolean]))).annotate({ description: "Extra 4get params (lang, country, ...)." }),
  timeoutSeconds: Schema.optional(Schema.Number).annotate({ description: "Timeout in seconds (1-120, default 20)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  kind: Schema.optional(Schema.String),
  baseUrl: Schema.optional(Schema.String),
  url: Schema.optional(Schema.String),
  results: Schema.optional(Schema.Array(Schema.Struct({
    title: Schema.optional(Schema.String),
    url: Schema.optional(Schema.String),
    snippet: Schema.optional(Schema.String),
  }))),
  pageToken: Schema.optional(Schema.String),
  raw: Schema.optional(Schema.Unknown),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

type Env = Record<string, string | undefined>

/** Base URLs to try, in order: explicit input, then env pin, then the public instances. */
export function resolveInstances(input: typeof Input.Type, env: Env = {}): string[] {
  const pinned = input.baseUrl ?? env.MAKAICODE_FOURGET_BASE_URL ?? env.FOURGET_BASE_URL
  if (pinned) return [pinned.replace(/\/+$/, "")]
  return DEFAULT_INSTANCES.map((u) => u.replace(/\/+$/, ""))
}

/** Builds the 4get API URL exactly as the 4get server expects (s=query or npt=page token + extras). */
export function buildUrl(input: typeof Input.Type, baseUrl: string): string {
  const kind = input.kind ?? "web"
  baseUrl = baseUrl.replace(/\/+$/, "")
  const extra: Record<string, string | number | boolean> = { ...(input.extraParams ?? {}) }
  if (input.engine) extra.scraper = input.engine
  if (kind === "web" && input.extendedSearch) extra.extendedsearch = "true"
  const params = new URLSearchParams()
  if (input.pageToken) params.set("npt", input.pageToken)
  else if (input.query) params.set("s", input.query)
  for (const [k, v] of Object.entries(extra)) params.set(k, typeof v === "boolean" ? (v ? "true" : "false") : String(v))
  return `${baseUrl}/api/v1/${kind}?${params.toString()}`
}

/** Normalizes a 4get payload: keeps title/url/snippet and the next-page token when present. */
export function parsePayload(data: unknown): { results: Array<{ title?: string; url?: string; snippet?: string }>; pageToken?: string } {
  const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>
  const listRaw = (obj.web ?? obj.image ?? obj.news ?? obj.results ?? []) as unknown
  const list = Array.isArray(listRaw) ? listRaw : []
  const results = list.slice(0, 100).map((item) => {
    const it = (item && typeof item === "object" ? item : {}) as Record<string, unknown>
    const str = (v: unknown) => (typeof v === "string" ? v : undefined)
    return {
      ...(str(it.title) === undefined ? {} : { title: str(it.title) }),
      ...(str(it.url) === undefined ? {} : { url: str(it.url) }),
      ...(str(it.snippet ?? it.description) === undefined ? {} : { snippet: str(it.snippet ?? it.description) }),
    }
  })
  const npt = typeof obj.npt === "string" ? obj.npt : undefined
  return { results, ...(npt ? { pageToken: npt } : {}) }
}

async function queryInstance(
  input: typeof Input.Type,
  baseUrl: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<Output> {
  const kind = input.kind ?? "web"
  const url = buildUrl(input, baseUrl)
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) })
    const text = await res.text()
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      return { ok: false, kind, baseUrl, url, error: `4get returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}` }
    }
    if (!res.ok) return { ok: false, kind, baseUrl, url, error: `4get HTTP ${res.status}: ${text.slice(0, 200)}` }
    const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>
    if (obj.status !== undefined && obj.status !== "ok")
      return { ok: false, kind, baseUrl, url, error: `4get status=${String(obj.status)}: ${String(obj.message ?? obj.error ?? obj.detail ?? "unknown error")}` }
    return { ok: true, kind, baseUrl, url, ...parsePayload(data), raw: data }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    return { ok: false, kind, baseUrl, url, error: /abort|timeout/i.test(msg) ? `4get timeout after ${timeoutMs / 1000}s (${baseUrl})` : msg }
  }
}

export async function metasearch(input: typeof Input.Type, env: Env = {}): Promise<Output> {
  if (!input.pageToken && !input.query) return { ok: false, error: "query is required (or provide pageToken for pagination)" }
  const pass = input.pass ?? env.MAKAICODE_FOURGET_PASS ?? env.FOURGET_PASS
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "makaicode-metasearch/4get" }
  if (pass) headers.Cookie = `pass=${encodeURIComponent(pass)}`
  const timeoutMs = Math.min(Math.max(input.timeoutSeconds ?? 20, 1), 120) * 1000
  const instances = resolveInstances(input, env)
  const errors: string[] = []
  for (const base of instances) {
    const r = await queryInstance(input, base, headers, timeoutMs)
    if (r.ok) return r
    errors.push(`${base}: ${r.error}`)
  }
  return { ok: false, error: `no 4get instance answered. Tried: ${errors.join(" | ") || "none"}` }
}

export const Plugin = {
  id: "opencode.tool.metasearch",
  effect: Effect.fn("MetasearchTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Metasearch via a 4get instance (aggregates DuckDuckGo, Google, Brave, etc.). Web/images/news, pagination, engine choice. Set FOURGET_BASE_URL (default http://127.0.0.1:8087) and FOURGET_PASS if required. Falls back to websearch if no instance is reachable.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: [input.query ?? input.pageToken ?? "*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run metasearch", error })),
                Effect.flatMap(() => Effect.promise(() => metasearch(input))),
                Effect.map((result) => ({
                  output: result,
                  content: result.ok
                    ? (result.results?.length
                        ? result.results.map((r) => `## [${r.title ?? r.url}]\n${r.url}${r.snippet ? `\n\n${r.snippet}` : ""}`).join("\n\n") + (result.pageToken ? `\n\n(next page token: ${result.pageToken})` : "")
                        : "No results.")
                    : `metasearch failed: ${result.error}`,
                  metadata: { ok: result.ok },
                })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
