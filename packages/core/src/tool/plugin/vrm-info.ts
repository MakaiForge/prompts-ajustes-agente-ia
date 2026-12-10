export * as VrmInfoTool from "./vrm-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"
import { parseGlb } from "./gltf.js"

export const name = "vrm-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Caminho do arquivo .vrm/.glb." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  vrmVersion: Schema.optional(Schema.String),
  specVersion: Schema.optional(Schema.String),
  meta: Schema.optional(Schema.Unknown),
  humanBones: Schema.optional(Schema.Array(Schema.String)),
  expressions: Schema.optional(Schema.Array(Schema.String)),
  springBones: Schema.optional(Schema.Number),
  lookAt: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    const g = parseGlb(readFileSync(input.path))
    const ext = g.json.extensions ?? {}
    const v1 = ext["VRMC_vrm"] as any | undefined
    const v0 = ext["VRM"] as any | undefined
    if (v1) {
      const human = v1.humanoid?.humanBones ?? {}
      const preset = v1.expressions?.preset ?? {}
      return {
        ok: true,
        vrmVersion: "1.0",
        specVersion: v1.specVersion,
        meta: v1.meta,
        humanBones: Object.keys(human),
        expressions: Object.keys(preset),
        springBones: Array.isArray(v1.springBone?.springs) ? v1.springBone.springs.length : 0,
        lookAt: !!v1.lookAt,
      }
    }
    if (v0) {
      const human = v0.humanoid?.humanBones ?? []
      const bones: string[] = Array.isArray(human) ? human.map((b: any) => b?.bone) : []
      const blendShapes = v0.blendShapeMaster?.blendShapeGroups ?? []
      return {
        ok: true,
        vrmVersion: "0.x",
        specVersion: v0.exporterVersion,
        meta: v0.meta,
        humanBones: bones,
        expressions: blendShapes.map((b: any) => b?.presetName ?? b?.name).filter(Boolean),
        springBones: Array.isArray(v0.secondaryAnimation?.boneGroups) ? v0.secondaryAnimation.boneGroups.length : 0,
        lookAt: !!v0.firstPerson?.lookAt,
      }
    }
    return { ok: false, error: "nao e VRM (sem extensao VRM/VRMC_vrm)" }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.vrm-info",
  effect: Effect.fn("VrmInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Le metadados de VRM 0.x ou 1.0: versão, meta (autor/licença/uso), bones humanoid, expressões, spring bones, lookAt.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run vrm-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `vrm-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
