export * as MathTool from "./math.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Permission } from "../../permission.js"

export const name = "math"

export const Input = Schema.Struct({
  expression: Schema.String.annotate({
    description: "Arithmetic expression with numbers, + - * / % ^ ( ), and pi/e. No variables or function calls.",
  }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Number),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const evaluate = (expr: string): number => {
  const tokens = expr.match(/\d+\.?\d*|[+\-*/%^()]|pi|e/gi) ?? []
  let i = 0
  const peek = () => tokens[i]
  const sum = (): number => {
    let v = term()
    while (peek() === "+" || peek() === "-") { const op = tokens[i++]; v = op === "+" ? v + term() : v - term() }
    return v
  }
  const term = (): number => {
    let v = power()
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = tokens[i++]
      const r = power()
      v = op === "*" ? v * r : op === "/" ? v / r : v % r
    }
    return v
  }
  const power = (): number => { const b = unary(); if (peek() === "^") { i++; return Math.pow(b, power()) } return b }
  const unary = (): number => { if (peek() === "-") { i++; return -unary() } if (peek() === "+") { i++; return unary() } return atom() }
  const atom = (): number => {
    const t = tokens[i++]
    if (t === "(") { const v = sum(); if (tokens[i++] !== ")") throw new Error("missing )"); return v }
    if (t === undefined) throw new Error("unexpected end")
    if (/^pi$/i.test(t)) return Math.PI
    if (/^e$/i.test(t)) return Math.E
    if (/^\d/.test(t)) return Number(t)
    throw new Error("unexpected token: " + t)
  }
  const v = sum()
  if (i < tokens.length) throw new Error("unexpected token: " + tokens[i])
  return v
}

export const run = (input: typeof Input.Type): Output => {
  try {
    const value = evaluate(input.expression)
    if (!Number.isFinite(value)) throw new Error("result is not finite")
    return { ok: true, value }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const Plugin = {
  id: "opencode.tool.math",
  effect: Effect.fn("MathTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Evaluate an arithmetic expression safely (no eval): + - * / % ^, parentheses, pi, e.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run math", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? String(result.value) : "math error: " + result.error, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}