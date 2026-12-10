export * as RegexTool from "./regex.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "regex"

export const Input = Schema.Struct({
  action: Schema.Literals(["test", "replace", "split"]).annotate({
    description: "test: find matches; replace: substitute matches; split: cut the text on matches.",
  }),
  pattern: Schema.String.annotate({ description: "Regular expression (JavaScript syntax)." }),
  text: Schema.String.annotate({ description: "Text to apply the pattern to." }),
  flags: Schema.optional(Schema.String).annotate({
    description: "Flags: g, i, m, s, u, y. Default: 'g' for replace/split, '' for test.",
  }),
  replacement: Schema.optional(Schema.String).annotate({
    description: "replace only: replacement string ($1, $<name>, $& supported).",
  }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  matches: Schema.optional(Schema.Array(Schema.Struct({ value: Schema.String, index: Schema.Number, groups: Schema.Array(Schema.NullOr(Schema.String)) }))),
  text: Schema.optional(Schema.String),
  parts: Schema.optional(Schema.Array(Schema.String)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const run = (input: typeof Input.Type): Output => {
  let re: RegExp
  try {
    const flags = input.flags ?? (input.action === "test" ? "" : "g")
    re = new RegExp(input.pattern, flags)
  } catch (error) {
    return { ok: false, error: `invalid pattern: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (input.action === "replace") {
    if (input.replacement === undefined) return { ok: false, error: "replace requires 'replacement'" }
    return { ok: true, text: input.text.replace(re, input.replacement) }
  }
  if (input.action === "split") return { ok: true, parts: input.text.split(re) }
  const global = re.global
  const matches: Array<{ value: string; index: number; groups: Array<string | null> }> = []
  if (!global) {
    const m = re.exec(input.text)
    if (m) matches.push({ value: m[0], index: m.index, groups: m.slice(1).map((g) => g ?? null) })
    return { ok: true, matches }
  }
  let m: RegExpExecArray | null
  let guard = 0
  while ((m = re.exec(input.text)) !== null) {
    matches.push({ value: m[0], index: m.index, groups: m.slice(1).map((g) => g ?? null) })
    if (m[0] === "") re.lastIndex++
    if (++guard > 100000) break
  }
  return { ok: true, matches }
}

export const Plugin = {
  id: "opencode.tool.regex",
  effect: Effect.fn("RegexTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description:
            "Apply a regular expression (JavaScript syntax) to text without shelling out: test (list matches with index and groups), replace (substitution), or split. Returns matches, the replaced text, or the split parts.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run regex", error })),
                Effect.map(() => {
                  const result = run(input)
                  const content = !result.ok
                    ? `Regex error: ${result.error}`
                    : result.text !== undefined
                      ? result.text
                      : result.parts !== undefined
                        ? JSON.stringify(result.parts)
                        : `${result.matches?.length ?? 0} match(es)`
                  return { output: result, content, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}