export * as UrlTool from "./url.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "url"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "build", "join", "encode", "decode"]).annotate({
    description: "parse: split a URL; build: from parts; join: resolve a relative against a base; encode/decode: component percent-encoding.",
  }),
  url: Schema.optional(Schema.String).annotate({ description: "URL for parse, or base for join." }),
  relative: Schema.optional(Schema.String).annotate({ description: "join: the relative reference." }),
  text: Schema.optional(Schema.String).annotate({ description: "encode/decode: the component." }),
  base: Schema.optional(Schema.String).annotate({ description: "build: origin, e.g. https://example.com." }),
  pathname: Schema.optional(Schema.String).annotate({ description: "build: path." }),
  search: Schema.optional(Schema.Record(Schema.String, Schema.String)).annotate({ description: "build: query params." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Unknown),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    switch (input.action) {
      case "parse": {
        const u = new URL(input.url ?? "")
        return { ok: true, value: { protocol: u.protocol, host: u.host, hostname: u.hostname, port: u.port, pathname: u.pathname, search: u.search, hash: u.hash, params: Object.fromEntries(u.searchParams) } }
      }
      case "build": {
        const u = new URL(input.pathname ?? "/", input.base ?? "http://localhost")
        for (const [k, v] of Object.entries(input.search ?? {})) u.searchParams.set(k, v)
        return { ok: true, text: u.toString() }
      }
      case "join":
        return { ok: true, text: new URL(input.relative ?? "", input.url ?? "").toString() }
      case "encode":
        return { ok: true, text: encodeURIComponent(input.text ?? "") }
      case "decode":
        return { ok: true, text: decodeURIComponent(input.text ?? "") }
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.url",
  effect: Effect.fn("UrlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse, build, join and percent-encode URLs using the WHATWG URL API.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run url", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : "url error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}