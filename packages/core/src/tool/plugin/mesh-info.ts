export * as MeshInfoTool from "./mesh-info.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { readFileSync } from "node:fs"
import { Permission } from "../../permission.js"

export const name = "mesh-info"

export const Input = Schema.Struct({
  path: Schema.String.annotate({ description: "Caminho de .obj, .ply (ascii) ou .stl (ascii/binário)." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  format: Schema.optional(Schema.String),
  vertices: Schema.optional(Schema.Number),
  faces: Schema.optional(Schema.Number),
  hasNormals: Schema.optional(Schema.Boolean),
  hasUVs: Schema.optional(Schema.Boolean),
  objects: Schema.optional(Schema.Number),
  bounds: Schema.optional(Schema.Struct({ min: Schema.Array(Schema.Number), max: Schema.Array(Schema.Number) })),
  bytes: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const boundsOf = (pts: number[][]) => {
  if (!pts.length) return undefined
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const p of pts) for (let i = 0; i < 3; i++) { if (p[i] < min[i]) min[i] = p[i]; if (p[i] > max[i]) max[i] = p[i] }
  return { min, max }
}

const parseObj = (text: string) => {
  let vertices = 0, faces = 0, normals = false, uvs = false, objects = 0
  const pts: number[][] = []
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("v ")) { vertices++; const p = line.split(/\s+/).slice(1, 4).map(Number); if (p.length === 3) pts.push(p) }
    else if (line.startsWith("vn ")) normals = true
    else if (line.startsWith("vt ")) uvs = true
    else if (line.startsWith("f ")) faces++
    else if (line.startsWith("o ") || line.startsWith("g ")) objects++
  }
  return { format: "obj", vertices, faces, hasNormals: normals, hasUVs: uvs, objects: objects || 1, bounds: boundsOf(pts) }
}

const parsePly = (text: string) => {
  const headerEnd = text.indexOf("end_header")
  const header = text.slice(0, headerEnd)
  const vertexCount = Number(/element vertex (\d+)/.exec(header)?.[1] ?? 0)
  const faceCount = Number(/element face (\d+)/.exec(header)?.[1] ?? 0)
  const hasNormals = /property float nx/.test(header)
  const hasUVs = /property float [su]/.test(header)
  return { format: "ply", vertices: vertexCount, faces: faceCount, hasNormals, hasUVs: hasUVs }
}

const parseStl = (buf: Buffer) => {
  const head = buf.toString("ascii", 0, 5)
  if (head === "solid" && buf.includes(Buffer.from("facet"))) {
    const text = buf.toString("utf8")
    const vertices = (text.match(/vertex\s/g) ?? []).length
    const faces = (text.match(/facet normal/g) ?? []).length
    return { format: "stl-ascii", vertices, faces, hasNormals: true, hasUVs: false }
  }
  // binário: 80 bytes header + uint32 triângulos + 50 bytes cada
  if (buf.length >= 84) {
    const tris = buf.readUInt32LE(80)
    if (buf.length >= 84 + tris * 50) return { format: "stl-binary", vertices: tris * 3, faces: tris, hasNormals: true, hasUVs: false }
  }
  throw new Error("STL inválido")
}

export const run = (input: typeof Input.Type): Output => {
  try {
    const buf = readFileSync(input.path)
    const text = buf.toString("utf8")
    const ext = input.path.toLowerCase().split(".").pop()
    let info: Omit<Output, "ok" | "bytes" | "error">
    if (ext === "obj") info = parseObj(text)
    else if (ext === "ply") info = parsePly(text)
    else if (ext === "stl") info = parseStl(buf)
    else return { ok: false, error: "extensão não suportada (obj/ply/stl)" }
    return { ok: true, ...info, bytes: buf.length }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.mesh-info",
  effect: Effect.fn("MeshInfoTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Inspeciona malhas 3D (OBJ, PLY ascii, STL ascii/binário): vértices, faces, normais, UVs, objetos e bounding box.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run mesh-info", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `mesh-info error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
