export * as JwtTool from "./jwt.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { createHmac, timingSafeEqual } from "node:crypto"
import { Permission } from "../../permission.js"

export const name = "jwt"

export const Input = Schema.Struct({
  action: Schema.Literals(["decode", "verify"]).annotate({ description: "decode: header+payload without verifying; verify: check HS256/384/512 signature and exp/nbf." }),
  token: Schema.String.annotate({ description: "JWT string." }),
  secret: Schema.optional(Schema.String).annotate({ description: "verify: HMAC secret." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  header: Schema.optional(Schema.Unknown),
  payload: Schema.optional(Schema.Unknown),
  signatureValid: Schema.optional(Schema.Boolean),
  expired: Schema.optional(Schema.Boolean),
  notBefore: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const b64urlDecode = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")
const b64url = (b: Buffer) => b.toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")

const ALGS: Record<string, string> = { HS256: "sha256", HS384: "sha384", HS512: "sha512" }

export const run = (input: typeof Input.Type): Output => {
  const parts = input.token.split(".")
  if (parts.length !== 3) return { ok: false, error: "JWT must have 3 parts" }
  let header: any, payload: any
  try {
    header = JSON.parse(b64urlDecode(parts[0]))
    payload = JSON.parse(b64urlDecode(parts[1]))
  } catch (e) {
    return { ok: false, error: "invalid JWT JSON: " + String(e) }
  }
  const now = Math.floor(Date.now() / 1000)
  const expired = typeof payload?.exp === "number" ? now >= payload.exp : undefined
  const notBefore = typeof payload?.nbf === "number" ? now < payload.nbf : undefined
  if (input.action === "decode") return { ok: true, header, payload, expired, notBefore }
  if (!input.secret) return { ok: false, header, payload, error: "verify requires secret" }
  const alg = ALGS[header?.alg]
  if (!alg) return { ok: false, header, payload, error: "unsupported alg (HS256/384/512 only): " + header?.alg }
  const expected = b64url(createHmac(alg, input.secret).update(parts[0] + "." + parts[1]).digest())
  const a = Buffer.from(expected)
  const b = Buffer.from(parts[2])
  const signatureValid = a.length === b.length && timingSafeEqual(a, b)
  return { ok: true, header, payload, signatureValid, expired, notBefore }
}

export const Plugin = {
  id: "opencode.tool.jwt",
  effect: Effect.fn("JwtTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Decode a JWT (header/payload, exp/nbf status) or verify an HS256/384/512 signature with a secret (constant-time).",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run jwt", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `jwt error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
