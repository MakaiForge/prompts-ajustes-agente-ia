export * as BlendshapeMapTool from "./blendshape-map.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "blendshape-map"

export const Input = Schema.Struct({
  action: Schema.Literals(["map", "toVrm", "toArkit"]).annotate({ description: "map: resolve source names to VRM presets; toVrm: list VRM targets; toArkit: reverse VRM preset to ARKit names." }),
  source: Schema.optional(Schema.Literals(["arkit", "mediapipe", "vrm"])).annotate({ description: "map: naming source (default arkit)." }),
  names: Schema.optional(Schema.Array(Schema.String)).annotate({ description: "map: blendshape names in the source." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  mappings: Schema.optional(Schema.Array(Schema.Struct({ source: Schema.String, vrm: Schema.String, weight: Schema.Number }))),
  unmapped: Schema.optional(Schema.Array(Schema.String)),
  targets: Schema.optional(Schema.Array(Schema.String)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

// ARKit (52) -> preset VRM 1.0. Pesos permitem combinar (ex.: jawOpen -> aa + oh).
export const ARKIT_TO_VRM: Record<string, { vrm: string; weight?: number }[]> = {
  jawOpen: [{ vrm: "aa", weight: 1 }, { vrm: "oh", weight: 0.25 }],
  mouthFunnel: [{ vrm: "ou" }],
  mouthPucker: [{ vrm: "ou" }],
  mouthSmile: [{ vrm: "happy", weight: 0.5 }],
  mouthSmileLeft: [{ vrm: "happy", weight: 0.25 }],
  mouthSmileRight: [{ vrm: "happy", weight: 0.25 }],
  mouthStretchLeft: [{ vrm: "ee", weight: 0.5 }],
  mouthStretchRight: [{ vrm: "ee", weight: 0.5 }],
  mouthClose: [{ vrm: "ih", weight: 0.3 }],
  mouthWide: [{ vrm: "ee" }],
  eyeBlinkLeft: [{ vrm: "blinkLeft" }],
  eyeBlinkRight: [{ vrm: "blinkRight" }],
  eyeBlink: [{ vrm: "blink" }],
  eyeLookUpLeft: [{ vrm: "lookUp" }], eyeLookUpRight: [{ vrm: "lookUp" }],
  eyeLookDownLeft: [{ vrm: "lookDown" }], eyeLookDownRight: [{ vrm: "lookDown" }],
  eyeLookInLeft: [{ vrm: "lookRight" }], eyeLookInRight: [{ vrm: "lookLeft" }],
  eyeLookOutLeft: [{ vrm: "lookLeft" }], eyeLookOutRight: [{ vrm: "lookRight" }],
  browInnerUp: [{ vrm: "sad", weight: 0.5 }],
  browDownLeft: [{ vrm: "angry", weight: 0.5 }], browDownRight: [{ vrm: "angry", weight: 0.5 }],
  cheekSquintLeft: [{ vrm: "happy", weight: 0.25 }], cheekSquintRight: [{ vrm: "happy", weight: 0.25 }],
  tongueOut: [{ vrm: "relaxed", weight: 0.2 }],
}

// MediaPipe FaceLandmarker blendshape names -> ARKit equivalent (subconjunto relevante).
export const MEDIAPIPE_TO_ARKIT: Record<string, string> = {
  jawOpen: "jawOpen",
  mouthFunnel: "mouthFunnel",
  mouthPucker: "mouthPucker",
  mouthSmileLeft: "mouthSmileLeft",
  mouthSmileRight: "mouthSmileRight",
  mouthStretchLeft: "mouthStretchLeft",
  mouthStretchRight: "mouthStretchRight",
  eyeBlinkLeft: "eyeBlinkLeft",
  eyeBlinkRight: "eyeBlinkRight",
  eyeLookUpLeft: "eyeLookUpLeft", eyeLookUpRight: "eyeLookUpRight",
  eyeLookDownLeft: "eyeLookDownLeft", eyeLookDownRight: "eyeLookDownRight",
  eyeLookInLeft: "eyeLookInLeft", eyeLookInRight: "eyeLookInRight",
  eyeLookOutLeft: "eyeLookOutLeft", eyeLookOutRight: "eyeLookOutRight",
  browInnerUp: "browInnerUp",
  browDownLeft: "browDownLeft", browDownRight: "browDownRight",
  cheekSquintLeft: "cheekSquintLeft", cheekSquintRight: "cheekSquintRight",
}

const VRM_PRESETS = ["happy", "angry", "sad", "relaxed", "aa", "ih", "ou", "ee", "oh", "blink", "blinkLeft", "blinkRight", "lookUp", "lookDown", "lookLeft", "lookRight", "neutral"]

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "toVrm") return { ok: true, targets: VRM_PRESETS }
  if (input.action === "toArkit") {
    const out: string[] = []
    for (const [k, v] of Object.entries(ARKIT_TO_VRM)) if (v.some((x) => x.vrm === input.names?.[0])) out.push(k)
    return { ok: true, mappings: out.map((s) => ({ source: s, vrm: input.names?.[0] ?? "", weight: 1 })) }
  }
  const source = input.source ?? "arkit"
  const mappings: { source: string; vrm: string; weight: number }[] = []
  const unmapped: string[] = []
  for (const raw of input.names ?? []) {
    const name = source === "mediapipe" ? (MEDIAPIPE_TO_ARKIT[raw] ?? raw) : raw
    const targets = source === "vrm" ? [{ vrm: raw, weight: 1 }] : ARKIT_TO_VRM[name]
    if (!targets) { unmapped.push(raw); continue }
    for (const t of targets) mappings.push({ source: raw, vrm: t.vrm, weight: t.weight ?? 1 })
  }
  return { ok: true, mappings, unmapped }
}

export const Plugin = {
  id: "opencode.tool.blendshape-map",
  effect: Effect.fn("BlendshapeMapTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Mapeia blendshapes de tracking (ARKit/MediaPipe) para presets de expressão VRM (aa/ih/ou/ee/oh, blink, happy, look*) com pesos; lista alvos ou faz o reverso.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run blendshape-map", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `blendshape-map error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
