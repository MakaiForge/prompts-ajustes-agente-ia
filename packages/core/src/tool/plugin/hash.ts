export * as HashTool from "./hash.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

import { createHash } from "node:crypto"

export const name = "hash"

const Algs = ["md5", "sha1", "sha256", "sha512"] as const

export const Input = Schema.Struct({
  text: Schema.String.annotate({ description: "Text (or base64-decoded bytes) to hash." }),
  algorithm: Schema.optional(Schema.Literals(Algs)).annotate({ description: "md5 | sha1 | sha256 (default) | sha512." }),
  encoding: Schema.optional(Schema.Literals(["hex", "base64"])).annotate({ description: "Output encoding (default hex)." }),
})

export const Output = Schema.Struct({ ok: Schema.Boolean, digest: Schema.optional(Schema.String), error: Schema.optional(Schema.String) })
export type Output = typeof Output.Type

export const run = (input: typeof Input.Type): Output => {
  try {
    const h = createHash(input.algorithm ?? "sha256").update(input.text, "utf8")
    const digest = h.digest(input.encoding ?? "hex")
    return { ok: true, digest }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.hash",
  effect: Effect.fn("HashTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Compute a cryptographic hash (md5/sha1/sha256/sha512) of text in hex or base64.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run hash", error })),
                Effect.map(() => {
                  const result = run(input)
                  return {
                    output: result,
                    content: result.ok ? JSON.stringify(result) : `hash error: ${result.error}`,
                    metadata: { ok: result.ok },
                  }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}