export * as HttpTool from "./http.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "http"

export const Input = Schema.Struct({
  url: Schema.String.annotate({ description: "Absolute http(s) URL." }),
  method: Schema.optional(Schema.Literals(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"])).annotate({ description: "HTTP method (default GET)." }),
  headers: Schema.optional(Schema.Record(Schema.String, Schema.String)).annotate({ description: "Request headers." }),
  body: Schema.optional(Schema.String).annotate({ description: "Request body (for POST/PUT/PATCH)." }),
  timeoutMs: Schema.optional(Schema.Number).annotate({ description: "Request timeout in ms (default 30000)." }),
  maxBytes: Schema.optional(Schema.Number).annotate({ description: "Truncate the returned body to this many bytes (default 100000)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  status: Schema.optional(Schema.Number),
  headers: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  body: Schema.optional(Schema.String),
  truncated: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const requestHttp = async (input: typeof Input.Type): Promise<Output> => {
  if (!/^https?:\/\//i.test(input.url)) return { ok: false, error: "url must start with http:// or https://" }
  const max = input.maxBytes ?? 100000
  try {
    const res = await fetch(input.url, {
      method: input.method ?? "GET",
      headers: input.headers,
      body: input.body,
      signal: AbortSignal.timeout(input.timeoutMs ?? 30000),
    })
    const raw = await res.text()
    const truncated = raw.length > max
    const headers: Record<string, string> = {}
    res.headers.forEach((v, k) => { headers[k] = v })
    return { ok: res.ok, status: res.status, headers, body: truncated ? raw.slice(0, max) : raw, truncated }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.http",
  effect: Effect.fn("HttpTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Make an HTTP(S) request (GET/HEAD/POST/PUT/PATCH/DELETE) and return status, headers and (truncated) body.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run http", error })),
                Effect.flatMap(() => Effect.promise(() => requestHttp(input))),
                Effect.map((result) => ({
                  output: result,
                  content: result.ok ? (result.body ?? JSON.stringify(result)) : `http error: ${result.error}`,
                  metadata: { ok: result.ok },
                })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}