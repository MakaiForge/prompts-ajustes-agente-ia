export * as VrmValidateTool from "./vrm-validate.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"
import { parseGlb } from "./gltf.js"
import { OPTIONAL_HUMAN_BONES, REQUIRED_HUMAN_BONES, VRMC_VRM_SCHEMA, validate } from "./vrm-schema.js"

export const name = "vrm-validate"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Caminho do arquivo .vrm (VRM 1.0)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  valid: Schema.optional(Schema.Boolean),
  missingBones: Schema.optional(Schema.Array(Schema.String)),
  unknownBones: Schema.optional(Schema.Array(Schema.String)),
  issues: Schema.optional(Schema.Array(Schema.Struct({ path: Schema.String, message: Schema.String }))),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    const g = parseGlb(readFileSync(input.path))
    const ext = g.json.extensions ?? {}
    const v1 = ext["VRMC_vrm"] as any | undefined
    if (!v1) {
      if (ext["VRM"]) return { ok: true, valid: undefined, issues: [{ path: "$", message: "VRM 0.x: validação estrutural detalhada só para 1.0; use vrm-info" }] }
      return { ok: false, error: "nao e VRM (sem VRMC_vrm/VRM)" }
    }
    const issues = validate(v1, VRMC_VRM_SCHEMA, "VRMC_vrm")
    const bones = Object.keys(v1.humanoid?.humanBones ?? {})
    const known = new Set([...REQUIRED_HUMAN_BONES, ...OPTIONAL_HUMAN_BONES])
    const missingBones = REQUIRED_HUMAN_BONES.filter((b) => !bones.includes(b))
    const unknownBones = bones.filter((b) => !known.has(b))
    return { ok: true, valid: issues.length === 0 && missingBones.length === 0, missingBones, unknownBones, issues }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.vrm-validate",
  effect: Effect.fn("VrmValidateTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Valida um VRM 1.0 offline: JSON Schema estrutural do VRMC_vrm + bones humanoid obrigatórios ausentes + bones desconhecidos.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run vrm-validate", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `vrm-validate error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
