export * as TomlTool from "./toml.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "toml"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "stringify"]).annotate({ description: "parse: TOML to JSON; stringify: JSON object to TOML." }),
  text: Schema.optional(Schema.String).annotate({ description: "TOML text for parse." }),
  value: Schema.optional(Schema.Unknown).annotate({ description: "Object for stringify." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Unknown),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

type Obj = Record<string, unknown>

const parseValue = (raw: string): unknown => {
  const s = raw.trim()
  if (s.startsWith('"') || s.startsWith("'")) {
    if (s.startsWith('"""') || s.startsWith("'''")) {
      const q = s.slice(0, 3); const body = s.slice(3, s.length - 3)
      return q === '"""' ? body.replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"') : body
    }
    const body = s.slice(1, -1)
    return s[0] === '"' ? body.replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"').replace(/\\\\/g, "\\") : body
  }
  if (s.startsWith("[")) return splitArray(s.slice(1, -1)).map(parseValue).filter((_, i, arr) => arr.length)
  if (s.startsWith("{")) {
    const out: Obj = {}
    for (const part of splitTop(s.slice(1, -1), ",")) {
      if (!part.trim()) continue
      const eq = part.indexOf("=")
      out[part.slice(0, eq).trim().replace(/^["']|["']$/g, "")] = parseValue(part.slice(eq + 1))
    }
    return out
  }
  if (s === "true") return true
  if (s === "false") return false
  if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10)
  if (/^[+-]?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return parseFloat(s)
  return s
}

const splitTop = (s: string, sep: string): string[] => {
  const out: string[] = []; let depth = 0; let cur = ""; let quote = ""
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quote) { cur += c; if (c === quote && s[i - 1] !== "\\") quote = ""; continue }
    if (c === '"' || c === "'") { quote = c; cur += c; continue }
    if (c === "[" || c === "{" || c === "(") depth++
    if (c === "]" || c === "}" || c === ")") depth--
    if (c === sep && depth === 0) { out.push(cur); cur = ""; continue }
    cur += c
  }
  if (cur.trim()) out.push(cur)
  return out
}

const splitArray = (s: string) => splitTop(s, ",").map((x) => x.trim()).filter((x) => x !== "")

export const parseToml = (text: string): Obj => {
  const root: Obj = {}
  let current: Obj = root
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === "" || line.startsWith("#")) continue
    if (line.startsWith("[[") && line.endsWith("]]")) {
      const path = line.slice(2, -2).trim().split(".").map((p) => p.trim())
      let node = root
      for (let i = 0; i < path.length - 1; i++) node = (node[path[i]] ??= {}) as Obj
      const arr = (node[path[path.length - 1]] ??= []) as Obj[]
      const entry: Obj = {}
      arr.push(entry)
      current = entry
      continue
    }
    if (line.startsWith("[") && line.endsWith("]")) {
      const path = line.slice(1, -1).trim().split(".").map((p) => p.trim().replace(/^["']|["']$/g, ""))
      let node = root
      for (const p of path) node = (node[p] ??= {}) as Obj
      current = node
      continue
    }
    const eq = line.indexOf("=")
    if (eq === -1) throw new Error("invalid TOML line: " + line)
    const key = line.slice(0, eq).trim().replace(/^["']|["']$/g, "")
    current[key] = parseValue(line.slice(eq + 1).split(/\s#/)[0])
  }
  return root
}

const ser = (v: unknown): string => {
  if (typeof v === "string") return JSON.stringify(v)
  if (typeof v === "number" || typeof v === "boolean") return String(v)
  if (Array.isArray(v)) return "[" + v.map(ser).join(", ") + "]"
  if (v && typeof v === "object") return "{ " + Object.entries(v as Obj).map(([k, x]) => k + " = " + ser(x)).join(", ") + " }"
  return JSON.stringify(v)
}

export const stringifyToml = (value: Obj): string => {
  const scalars: string[] = []
  const tables: string[] = []
  for (const [k, v] of Object.entries(value)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const inner = Object.entries(v as Obj).map(([ik, iv]) => ik + " = " + ser(iv)).join("\n")
      tables.push("[" + k + "]\n" + inner)
    } else scalars.push(k + " = " + ser(v))
  }
  return [scalars.join("\n"), ...tables].filter(Boolean).join("\n\n")
}

export const run = (input: typeof Input.Type): Output => {
  try {
    if (input.action === "parse") return { ok: true, value: parseToml(input.text ?? "") }
    return { ok: true, text: stringifyToml((input.value ?? {}) as Obj) }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.toml",
  effect: Effect.fn("TomlTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse TOML to JSON (tables, arrays of tables, inline tables, arrays, strings, numbers, booleans) or stringify a JSON object to TOML.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run toml", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `toml error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
