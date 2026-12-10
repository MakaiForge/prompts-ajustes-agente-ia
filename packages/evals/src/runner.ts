export * as EvalRunner from "./runner.js"

import type { Check, Scenario } from "./scenario.js"

/** Sends one prompt and returns the assistant's final text. */
export type Send = (input: { readonly prompt: string; readonly model?: string }) => Promise<string>

export interface CheckResult {
  readonly check: Check
  readonly passed: boolean
  readonly message?: string
}

export interface ScenarioResult {
  readonly name: string
  readonly passed: boolean
  readonly output: string
  readonly checks: readonly CheckResult[]
  readonly error?: string
  readonly durationMs: number
}

function describe(check: Check): string {
  switch (check.kind) {
    case "contains":
      return `contains ${JSON.stringify(check.value)}`
    case "matches":
      return `matches /${check.pattern}/`
    case "not-contains":
      return `does not contain ${JSON.stringify(check.value)}`
    case "equals":
      return `equals ${JSON.stringify(check.value)}`
    case "custom":
      return `custom:${check.name}`
  }
}

export async function check(assertion: Check, output: string): Promise<CheckResult> {
  try {
    const passed = await (async () => {
      switch (assertion.kind) {
        case "contains": {
          const haystack = assertion.caseInsensitive ? output.toLowerCase() : output
          const needle = assertion.caseInsensitive ? assertion.value.toLowerCase() : assertion.value
          return haystack.includes(needle)
        }
        case "matches":
          return new RegExp(assertion.pattern, assertion.flags).test(output)
        case "not-contains":
          return !output.includes(assertion.value)
        case "equals":
          return output === assertion.value
        case "custom":
          return await assertion.run(output)
      }
    })()
    return passed ? { check: assertion, passed } : { check: assertion, passed, message: `failed: ${describe(assertion)}` }
  } catch (error) {
    return { check: assertion, passed: false, message: `error in ${describe(assertion)}: ${error instanceof Error ? error.message : String(error)}` }
  }
}

/** Runs one scenario against a `Send`. Never throws: a failure is part of the result. */
export async function run(scenario: Scenario, send: Send): Promise<ScenarioResult> {
  const started = performance.now()
  let output = ""
  let error: string | undefined
  try {
    output = await send({ prompt: scenario.prompt, model: scenario.model })
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause)
  }
  const checks = error ? [] : await Promise.all(scenario.checks.map((assertion) => check(assertion, output)))
  return {
    name: scenario.name,
    passed: error === undefined && checks.every((result) => result.passed),
    output,
    checks,
    error,
    durationMs: Math.round(performance.now() - started),
  }
}

export interface RunOptions {
  readonly filter?: (scenario: Scenario) => boolean
  /** Keep going after a failing scenario (default true). */
  readonly continueOnFailure?: boolean
  readonly onResult?: (result: ScenarioResult) => void
}

/** Runs many scenarios, optionally in parallel, and returns every result. */
export async function runAll(
  scenarios: readonly Scenario[],
  send: Send,
  options: RunOptions & { readonly concurrency?: number } = {},
): Promise<readonly ScenarioResult[]> {
  const selected = options.filter ? scenarios.filter(options.filter) : [...scenarios]
  const results: ScenarioResult[] = []
  const limit = Math.max(1, options.concurrency ?? 1)
  let index = 0
  const workers = Array.from({ length: Math.min(limit, selected.length) }, async () => {
    for (;;) {
      const current = index++
      const scenario = selected[current]
      if (!scenario) return
      const result = await run(scenario, send)
      results.push(result)
      options.onResult?.(result)
      if (!result.passed && options.continueOnFailure === false) return
    }
  })
  await Promise.all(workers)
  return selected.map((scenario) => results.find((result) => result.name === scenario.name)!).filter(Boolean)
}
