export * as SemverTool from "./semver.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "semver"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "compare", "satisfies", "inc"]).annotate({ description: "parse: version to parts; compare: a vs b (-1/0/1); satisfies: version against a range; inc: bump major/minor/patch." }),
  version: Schema.optional(Schema.String).annotate({ description: "Version (parse/compare a/satisfies/inc)." }),
  other: Schema.optional(Schema.String).annotate({ description: "compare: second version b." }),
  range: Schema.optional(Schema.String).annotate({ description: "satisfies: range like >=1.2.0 <2.0.0, ^1.2.3, ~1.2, 1.x, *." }),
  release: Schema.optional(Schema.Literals(["major", "minor", "patch"])).annotate({ description: "inc: which part to bump." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  parsed: Schema.optional(Schema.Struct({ major: Schema.Number, minor: Schema.Number, patch: Schema.Number, prerelease: Schema.Array(Schema.String), build: Schema.Array(Schema.String) })),
  comparison: Schema.optional(Schema.Number),
  satisfies: Schema.optional(Schema.Boolean),
  version: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

type V = { major: number; minor: number; patch: number; prerelease: string[]; build: string[] }

export const parse = (s: string): V | null => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-.]+))?(?:\+([0-9A-Za-z-.]+))?$/.exec(s.trim())
  if (!m) return null
  return { major: +m[1], minor: +m[2], patch: +m[3], prerelease: m[4] ? m[4].split(".") : [], build: m[5] ? m[5].split(".") : [] }
}

const cmpPre = (a: string[], b: string[]): number => {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === undefined) return -1
    if (b[i] === undefined) return 1
    const na = /^\d+$/.test(a[i]), nb = /^\d+$/.test(b[i])
    if (na && nb) { const d = +a[i] - +b[i]; if (d) return Math.sign(d) }
    else if (na !== nb) return na ? -1 : 1
    else if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1
  }
  return 0
}

export const compare = (a: V, b: V): number =>
  a.major - b.major || a.minor - b.minor || a.patch - b.patch || cmpPre(a.prerelease, b.prerelease)

const cmpOne = (v: V, op: string, target: V): boolean => {
  const c = compare(v, target)
  switch (op) {
    case ">": return c > 0
    case ">=": return c >= 0
    case "<": return c < 0
    case "<=": return c <= 0
    case "=": case "": return c === 0
    default: return false
  }
}

// Expande ^ e ~ e x-ranges em comparadores.
const expand = (range: string): string[] => {
  const out: string[] = []
  for (let token of range.split(/\s+/).filter(Boolean)) {
    if (token === "*" || token === "x" || token === "X") { out.push(">=0.0.0"); continue }
    let op = ""
    const m = /^(\^|~|>=|<=|>|<|=)?(.*)$/.exec(token)!
    op = m[1] ?? ""
    const rest = m[2]
    // x-ranges: 1.x / 1.2.x / 1 / 1.2 => wildcard no menor nivel dado
    const xs = rest.split(".")
    if (xs.some((p) => p === "x" || p === "X" || p === "*" || p === "")) {
      const major = parseInt(xs[0], 10)
      const minor = xs.length > 1 && /^\d+$/.test(xs[1]) ? parseInt(xs[1], 10) : undefined
      if (!Number.isFinite(major)) { out.push(">=0.0.0"); continue }
      if (minor === undefined) { out.push(">=" + major + ".0.0"); out.push("<" + (major + 1) + ".0.0") }
      else { out.push(">=" + major + "." + minor + ".0"); out.push("<" + major + "." + (minor + 1) + ".0") }
      continue
    }
    const base = parse(rest.includes(".") && rest.split(".").length >= 3 ? rest : rest + (rest.split(".").length === 1 ? ".0.0" : ".0"))
    if (!base) { out.push("INVALID"); continue }
    if (op === "^") {
      out.push(">=" + [base.major, base.minor, base.patch].join("."))
      if (base.major > 0) out.push("<" + (base.major + 1) + ".0.0")
      else if (base.minor > 0) out.push("<0." + (base.minor + 1) + ".0")
      else out.push("<0.0." + (base.patch + 1))
    } else if (op === "~") {
      out.push(">=" + [base.major, base.minor, base.patch].join("."))
      out.push("<" + base.major + "." + (base.minor + 1) + ".0")
    } else out.push(op + [base.major, base.minor, base.patch].join("."))
  }
  return out
}

export const satisfies = (v: V, range: string): boolean => {
  const comps = expand(range.trim())
  return comps.every((c) => {
    if (c === "INVALID") return false
    const m = /^(>=|<=|>|<|=)?(.*)$/.exec(c)!
    const t = parse(m[2])
    if (!t) return false
    return cmpOne(v, m[1] ?? "", t)
  })
}

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "satisfies") {
    const v = parse(input.version ?? "")
    if (!v) return { ok: false, error: "invalid version" }
    if (!input.range) return { ok: false, error: "satisfies requires range" }
    return { ok: true, satisfies: satisfies(v, input.range) }
  }
  const v = parse(input.version ?? "")
  if (!v) return { ok: false, error: "invalid version: " + input.version }
  if (input.action === "parse") return { ok: true, parsed: v }
  if (input.action === "inc") {
    const rel = input.release ?? "patch"
    const next = { major: v.major, minor: v.minor, patch: v.patch, prerelease: [] as string[], build: [] as string[] }
    if (rel === "major") { next.major++; next.minor = 0; next.patch = 0 }
    else if (rel === "minor") { next.minor++; next.patch = 0 }
    else next.patch++
    return { ok: true, version: [next.major, next.minor, next.patch].join(".") }
  }
  const b = parse(input.other ?? "")
  if (!b) return { ok: false, error: "invalid other: " + input.other }
  return { ok: true, comparison: Math.sign(compare(v, b)) }
}

export const Plugin = {
  id: "opencode.tool.semver",
  effect: Effect.fn("SemverTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Semantic versioning: parse, compare two versions, check a version against a range (^, ~, x-ranges, comparators) or bump major/minor/patch.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run semver", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `semver error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
