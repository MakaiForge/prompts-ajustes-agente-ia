export * as HmacTool from "./hmac.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { createHmac, timingSafeEqual } from "node:crypto"
import { Permission } from "../../permission.js"

export const name = "hmac"

export const Input = Schema.Struct({
  action: Schema.Literals(["sign", "verify"]).annotate({ description: "sign: HMAC of text; verify: constant-time compare against expected." }),
  text: Schema.String.annotate({ description: "Message to sign/verify." }),
  key: Schema.String.annotate({ description: "Secret key." }),
  algorithm: Schema.optional(Schema.Literals(["md5", "sha1", "sha256", "sha512"])).annotate({ description: "Hash algorithm (default sha256)." }),
  encoding: Schema.optional(Schema.Literals(["hex", "base64"])).annotate({ description: "Output encoding (default hex)." }),
  expected: Schema.optional(Schema.String).annotate({ description: "verify: expected MAC in the chosen encoding." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  mac: Schema.optional(Schema.String),
  valid: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const sign = (text: string, key: string, algorithm = "sha256", encoding: "hex" | "base64" = "hex") =>
  createHmac(algorithm, key).update(text).digest(encoding)

export const verify = (text: string, key: string, expected: string, algorithm = "sha256", encoding: "hex" | "base64" = "hex") => {
  const mac = sign(text, key, algorithm, encoding)
  const a = Buffer.from(mac)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const run = (input: typeof Input.Type): Output => {
  const alg = input.algorithm ?? "sha256"
  const enc = input.encoding ?? "hex"
  if (input.action === "verify") {
    if (input.expected === undefined) return { ok: false, error: "verify requires expected" }
    return { ok: true, valid: verify(input.text, input.key, input.expected, alg, enc) }
  }
  return { ok: true, mac: sign(input.text, input.key, alg, enc) }
}

export const Plugin = {
  id: "opencode.tool.hmac",
  effect: Effect.fn("HmacTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Compute or verify an HMAC (md5/sha1/sha256/sha512, hex/base64). Verify uses constant-time comparison.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run hmac", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `hmac error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
