export * as GlbInfoTool from "./glb-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"
import { parseGlb } from "./gltf.js"

export const name = "glb-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Caminho do arquivo .glb/.gltf binário (VRM é GLB)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  version: Schema.optional(Schema.Number),
  generator: Schema.optional(Schema.String),
  assetVersion: Schema.optional(Schema.String),
  chunks: Schema.optional(Schema.Array(Schema.Struct({ type: Schema.String, length: Schema.Number }))),
  counts: Schema.optional(Schema.Struct({ nodes: Schema.Number, meshes: Schema.Number, materials: Schema.Number, textures: Schema.Number, images: Schema.Number, animations: Schema.Number, skins: Schema.Number, accessors: Schema.Number })),
  extensionsUsed: Schema.optional(Schema.Array(Schema.String)),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const len = (v: unknown) => (Array.isArray(v) ? v.length : 0)

export const run = (input: typeof Input.Type): Output => {
  try {
    const buf = readFileSync(input.path)
    const g = parseGlb(buf)
    return {
      ok: true,
      version: g.version,
      generator: g.json.asset?.generator,
      assetVersion: g.json.asset?.version,
      chunks: g.chunks,
      counts: {
        nodes: len(g.json.nodes),
        meshes: len(g.json.meshes),
        materials: len(g.json.materials),
        textures: len(g.json.textures),
        images: len(g.json.images),
        animations: len(g.json.animations),
        skins: len(g.json.skins),
        accessors: len(g.json.accessors),
      },
      extensionsUsed: g.json.extensionsUsed ?? [],
      bytes: buf.length,
    }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.glb-info",
  effect: Effect.fn("GlbInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Inspeciona um GLB (VRM): versão, chunks JSON/BIN, contagens de nós/malhas/materiais/texturas/animações/skins e extensionsUsed.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run glb-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `glb-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
