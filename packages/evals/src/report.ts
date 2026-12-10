export * as EvalReport from "./report.js"

import type { ScenarioResult } from "./runner.js"

/** One line per scenario plus a summary, for a terminal or a CI log. */
export function text(results: readonly ScenarioResult[]): string {
  const lines: string[] = []
  for (const result of results) {
    const mark = result.passed ? "PASS" : "FAIL"
    lines.push(`${mark}  ${result.name}  (${result.durationMs}ms)`)
    if (result.error) lines.push(`      error: ${result.error}`)
    for (const check of result.checks) if (!check.passed) lines.push(`      - ${check.message}`)
  }
  const passed = results.filter((result) => result.passed).length
  lines.push("")
  lines.push(`${passed}/${results.length} scenarios passed`)
  return lines.join("\n")
}

/** Machine-readable form for dashboards or regressions between runs. */
export function json(results: readonly ScenarioResult[]): string {
  return JSON.stringify(
    {
      passed: results.every((result) => result.passed),
      total: results.length,
      scenarios: results.map((result) => ({
        name: result.name,
        passed: result.passed,
        durationMs: result.durationMs,
        error: result.error,
        failedChecks: result.checks.filter((check) => !check.passed).map((check) => check.message),
      })),
    },
    null,
    2,
  )
}

/** Exit code convention: 0 all passed, 1 some failed. */
export function exitCode(results: readonly ScenarioResult[]): number {
  return results.every((result) => result.passed) ? 0 : 1
}
