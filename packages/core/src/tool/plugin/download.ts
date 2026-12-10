export * as DownloadTool from "./download.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { Permission } from "../../permission.js"

export const name = "download"

export const Input = Schema.Struct({
  url: Schema.String.annotate({ description: "Absolute http(s) URL to download." }),
  dir: Schema.optional(Schema.String).annotate({ description: "Directory to save into (default: current directory). Created if missing." }),
  filename: Schema.optional(Schema.String).annotate({ description: "File name to save as. Default: derived from the URL / Content-Disposition." }),
  overwrite: Schema.optional(Schema.Boolean).annotate({ description: "Overwrite if the target exists (default false: picks name-1.ext instead)." }),
  headers: Schema.optional(Schema.Record(Schema.String, Schema.String)).annotate({ description: "Extra request headers." }),
  userAgent: Schema.optional(Schema.String).annotate({ description: "User-Agent header. Default: a browser UA (many sites reject unknown agents with 403)." }),
  timeoutMs: Schema.optional(Schema.Number).annotate({ description: "Request timeout in ms (default 60000)." }),
  maxBytes: Schema.optional(Schema.Number).annotate({ description: "Abort if the file is larger than this many bytes (default 100 MB)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  path: Schema.optional(Schema.String),
  bytes: Schema.optional(Schema.Number),
  contentType: Schema.optional(Schema.String),
  status: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const sanitize = (name: string) =>
  name.replace(/[\/\\:*?"<>|\x00-\x1f]/g, "_").replace(/^\.+/, "").slice(0, 200) || "download"

export const downloadFile = async (input: typeof Input.Type): Promise<Output> => {
  if (!/^https?:\/\//i.test(input.url)) return { ok: false, error: "url must start with http:// or https://" }
  const max = input.maxBytes ?? 100 * 1024 * 1024
  try {
    const ua =
      input.userAgent ??
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
    const res = await fetch(input.url, {
      headers: { "user-agent": ua, ...(input.headers ?? {}) },
      signal: AbortSignal.timeout(input.timeoutMs ?? 60000),
    })
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` }
    const contentType = res.headers.get("content-type") ?? undefined
    const disposition = res.headers.get("content-disposition") ?? ""
    const fromDisposition = /filename\*?=(?:UTF-8'')?["']?([^"';]+)/i.exec(disposition)?.[1]
    const u = new URL(input.url)
    const fromUrl = path.basename(u.pathname) || u.hostname.replace(/[^a-z0-9.-]/gi, "_")
    const base = sanitize(decodeURIComponent(input.filename ?? fromDisposition ?? fromUrl ?? "download"))
    const dir = path.resolve(input.dir ?? ".")
    mkdirSync(dir, { recursive: true })
    const ext = path.extname(base)
    const stem = base.slice(0, base.length - ext.length)
    let target = path.join(dir, base)
    if (!input.overwrite) {
      let i = 1
      while (existsSync(target)) target = path.join(dir, `${stem}-${i++}${ext}`)
    }
    const reader = res.body?.getReader()
    const chunks: Uint8Array[] = []
    let got = 0
    if (reader) {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (value) {
          got += value.length
          if (got > max) return { ok: false, status: res.status, error: `file exceeds maxBytes (${max})` }
          chunks.push(value)
        }
      }
    }
    const data = reader ? Buffer.concat(chunks) : Buffer.from(await res.arrayBuffer())
    // A Cloudflare/anti-bot challenge answers 200 with an HTML page, not the file. Never save it as the file.
    const ct = (contentType ?? "").toLowerCase()
    if (ct.includes("text/html")) {
      const head = data.subarray(0, 4096).toString("utf8")
      if (/just a moment|cf-challenge|challenge-platform|cf_chl|Attention Required|Enable JavaScript and cookies/i.test(head))
        return {
          ok: false,
          status: res.status,
          error:
            "blocked by an anti-bot challenge (Cloudflare). The link could not be fetched directly; open it in a real browser (browser tool) and save the file, or try the download URL shown on the page.",
        }
    }
    writeFileSync(target, data)
    return { ok: true, path: target, bytes: data.length, contentType, status: res.status }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.download",
  effect: Effect.fn("DownloadTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Download a file or image from an http(s) URL to disk. Returns the saved path and byte size. Never overwrites unless overwrite=true; aborts past maxBytes.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run download", error })),
                Effect.flatMap(() => Effect.promise(() => downloadFile(input))),
                Effect.map((result) => ({
                  output: result,
                  content: result.ok ? `saved ${result.bytes} bytes -> ${result.path}` : `download error: ${result.error}`,
                  metadata: { ok: result.ok },
                })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
