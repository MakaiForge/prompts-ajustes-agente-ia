export * as IniTool from "./ini.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "ini"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "stringify"]).annotate({ description: "parse: INI text to sections/keys; stringify: sections/keys to INI text." }),
  text: Schema.optional(Schema.String).annotate({ description: "INI text for parse." }),
  data: Schema.optional(Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.String))).annotate({ description: "Sections object for stringify (section -> key -> value)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  data: Schema.optional(Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.String))),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const parseIni = (text: string): Record<string, Record<string, string>> => {
  const out: Record<string, Record<string, string>> = { "": {} }
  let section = ""
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === "" || line.startsWith(";") || line.startsWith("#")) continue
    if (line.startsWith("[") && line.endsWith("]")) {
      section = line.slice(1, -1).trim()
      if (!out[section]) out[section] = {}
      continue
    }
    const eq = line.indexOf("=")
    const colon = line.indexOf(":")
    const sep = eq === -1 ? colon : colon === -1 || eq < colon ? eq : colon
    if (sep === -1) { out[section][line] = ""; continue }
    const key = line.slice(0, sep).trim()
    const value = line.slice(sep + 1).trim()
    out[section][key] = value
  }
  if (Object.keys(out[""]).length === 0) delete out[""]
  return out
}

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "parse") {
    return { ok: true, data: parseIni(input.text ?? "") }
  }
  const data = input.data ?? {}
  const blocks: string[] = []
  for (const section of Object.keys(data)) {
    const lines: string[] = []
    if (section !== "") lines.push("[" + section + "]")
    for (const key of Object.keys(data[section])) lines.push(key + " = " + data[section][key])
    if (lines.length > 0) blocks.push(lines.join("\n"))
  }
  return { ok: true, text: blocks.join("\n\n") }
}

export const Plugin = {
  id: "opencode.tool.ini",
  effect: Effect.fn("IniTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Parse or build INI files (sections, key=value, ; and # comments).",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run ini", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `ini error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
