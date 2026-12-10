export * as MakaiToolkitTools from "./makai-toolkit.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { promises as fs } from "node:fs"
import path from "node:path"

const InspectInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Directory to inspect (default: .)" }),
  depth: Schema.optionalKey(Schema.Int).annotate({ description: "Max depth (default 2, max 6)" }),
})
const InspectOutput = Schema.Struct({
  root: Schema.String,
  entries: Schema.Array(Schema.String),
  count: Schema.Int,
})

const CountInput = Schema.Struct({ text: Schema.String.annotate({ description: "Text to estimate tokens for" }) })
const CountOutput = Schema.Struct({ chars: Schema.Int, bytes: Schema.Int, estimatedTokens: Schema.Int })

const PackInput = Schema.Struct({
  path: Schema.optionalKey(Schema.String).annotate({ description: "Directory to pack (default: .)" }),
  maxFiles: Schema.optionalKey(Schema.Int).annotate({ description: "Max files (default 120)" }),
  maxBytesPerFile: Schema.optionalKey(Schema.Int).annotate({ description: "Max bytes per file (default 12000)" }),
})
const FileItem = Schema.Struct({ path: Schema.String, bytes: Schema.Int })
const PackOutput = Schema.Struct({
  root: Schema.String,
  files: Schema.Array(FileItem),
  totalBytes: Schema.Int,
  estimatedTokens: Schema.Int,
  content: Schema.String,
})

const SKIP = new Set([".git", "node_modules", "dist", "build", ".next", ".turbo", "target", "vendor", "__pycache__", ".cache"])
const estTokens = (text: string) => Math.ceil(text.length / 4)

async function walk(root: string, depth: number, out: string[]): Promise<void> {
  if (depth < 0) return
  let entries: import("node:fs").Dirent[]
  try { entries = await fs.readdir(root, { withFileTypes: true }) } catch { return }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP.has(e.name)) continue
    const full = path.join(root, e.name)
    if (e.isDirectory()) { out.push(full + "/"); await walk(full, depth - 1, out) }
    else if (e.isFile()) out.push(full)
  }
}

export const Plugin = {
  id: "opencode.tool.makai-toolkit",
  effect: Effect.fn("MakaiToolkitTools.Plugin")(function* (ctx: Context) {
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name: "inspect_project",
          description: "Inspect a local project tree (filtered) and return compact listing.",
          input: InspectInput,
          output: InspectOutput,
          options: { namespace: "dev", codemode: true },
          execute: (input) =>
            Effect.tryPromise({
              try: async () => {
                const root = path.resolve(input.path ?? ".")
                const entries: string[] = []
                await walk(root, Math.max(0, Math.min(6, input.depth ?? 2)), entries)
                const rel = entries.slice(0, 800).map((p) => p.startsWith(root) ? p.slice(root.length + 1) || "." : p)
                return { output: { root, entries: rel, count: rel.length } }
              },
              catch: (e) => new ToolFailure({ message: String(e) }),
            }),
        })
        editor.add({
          name: "count_tokens",
          description: "Estimate token count for text (chars/4 heuristic).",
          input: CountInput,
          output: CountOutput,
          options: { namespace: "dev", codemode: true },
          execute: (input) =>
            Effect.succeed({
              output: { chars: input.text.length, bytes: Buffer.byteLength(input.text, "utf8"), estimatedTokens: estTokens(input.text) },
            }),
        })
        editor.add({
          name: "pack_repository",
          description: "Pack local repository context (filtered snippets + token estimate). For large repos prefer repomix CLI/MCP.",
          input: PackInput,
          output: PackOutput,
          options: { namespace: "dev", codemode: true },
          execute: (input) =>
            Effect.tryPromise({
              try: async () => {
                const root = path.resolve(input.path ?? ".")
                const maxFiles = Math.max(1, Math.min(500, input.maxFiles ?? 120))
                const maxBytes = Math.max(256, Math.min(200000, input.maxBytesPerFile ?? 12000))
                const entries: string[] = []
                await walk(root, 8, entries)
                const files = entries.filter((p) => !p.endsWith("/")).slice(0, maxFiles)
                const picked: { path: string; bytes: number }[] = []
                let content = ""
                let total = 0
                for (const f of files) {
                  let text = ""
                  try { text = await fs.readFile(f, "utf8") } catch { continue }
                  if (text.includes("\u0000")) continue
                  const slice = text.slice(0, maxBytes)
                  const b = Buffer.byteLength(slice, "utf8")
                  total += b
                  const rel = f.startsWith(root) ? f.slice(root.length + 1) : f
                  picked.push({ path: rel, bytes: b })
                  content += `\n### ${rel}\n\n${slice}\n`
                  if (total > 400000) break
                }
                return { output: { root, files: picked, totalBytes: total, estimatedTokens: estTokens(content), content } }
              },
              catch: (e) => new ToolFailure({ message: String(e) }),
            }),
        })
      })
      .pipe(Effect.orDie)
  }),
}
