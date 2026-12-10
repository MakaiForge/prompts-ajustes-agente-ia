export * as PathTool from "./path.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "path"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "join", "normalize", "relative", "basename", "dirname", "extname"]).annotate({ description: "Path operations. Use windows:true for backslash semantics." }),
  path: Schema.optional(Schema.String).annotate({ description: "Primary path." }),
  paths: Schema.optional(Schema.Array(Schema.String)).annotate({ description: "join: segments to join." }),
  to: Schema.optional(Schema.String).annotate({ description: "relative: target path." }),
  windows: Schema.optional(Schema.Boolean).annotate({ description: "Use Windows (\\\\) semantics." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  text: Schema.optional(Schema.String),
  parsed: Schema.optional(Schema.Struct({ root: Schema.String, dir: Schema.String, base: Schema.String, ext: Schema.String, name: Schema.String })),
  segments: Schema.optional(Schema.Array(Schema.String)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  const win = input.windows ?? false
  const sep = win ? "\\" : "/"
  const p = input.path ?? ""
  const norm = (s: string) => {
    const parts = s.replace(/\\/g, "/").split("/")
    const out: string[] = []
    for (const part of parts) {
      if (part === "" || part === ".") { if (out.length === 0 && part === "") out.push(""); continue }
      else if (part === "..") { if (out.length > 1) out.pop() }
      else out.push(part)
    }
    return out.join(sep) || (win ? "." : ".")
  }
  switch (input.action) {
    case "join":
      return { ok: true, text: norm((input.paths ?? []).join("/")) }
    case "normalize":
      return { ok: true, text: norm(p) }
    case "relative": {
      const a = (input.path ?? "").replace(/\\/g, "/").split("/").filter(Boolean)
      const b = (input.to ?? "").replace(/\\/g, "/").split("/").filter(Boolean)
      let i = 0
      while (i < a.length && i < b.length && a[i] === b[i]) i++
      const up = a.slice(i).map(() => "..")
      const rel = [...up, ...b.slice(i)].join("/") || "."
      return { ok: true, text: win ? rel.replace(/\//g, "\\") : rel }
    }
    case "basename": {
      const parts = p.replace(/\\/g, "/").split("/").filter(Boolean)
      return { ok: true, text: parts[parts.length - 1] ?? "" }
    }
    case "dirname": {
      const isAbs = /^\/|^[A-Za-z]:/.test(p)
      const parts = p.replace(/\\/g, "/").split("/").filter(Boolean)
      parts.pop()
      const joined = parts.join(sep)
      return { ok: true, text: (isAbs && !win ? "/" : "") + joined || "." }
    }
    case "extname": {
      const base = p.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? ""
      const dot = base.lastIndexOf(".")
      return { ok: true, text: dot > 0 ? base.slice(dot) : "" }
    }
    case "parse": {
      const segs = p.replace(/\\/g, "/").split("/").filter(Boolean)
      const base = segs.pop() ?? ""
      const dot = base.lastIndexOf(".")
      return {
        ok: true,
        parsed: { root: win && /^[A-Za-z]:/.test(p) ? p.slice(0, 2) : p.startsWith("/") ? "/" : "", dir: segs.join(sep), base, ext: dot > 0 ? base.slice(dot) : "", name: dot > 0 ? base.slice(0, dot) : base },
        segments: p.replace(/\\/g, "/").split("/").filter(Boolean),
      }
    }
  }
}

export const Plugin = {
  id: "opencode.tool.path",
  effect: Effect.fn("PathTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Inspect/manipulate paths cross-platform: parse, join, normalize, relative, basename, dirname, extname. Set windows:true for backslash semantics.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run path", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `path error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
