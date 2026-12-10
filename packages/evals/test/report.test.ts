import { describe, expect, test } from "bun:test"
import { exitCode, json, text } from "../src/report.js"
import type { ScenarioResult } from "../src/runner.js"

const results: ScenarioResult[] = [
  { name: "a", passed: true, output: "", checks: [], durationMs: 1 },
  { name: "b", passed: false, output: "", checks: [{ check: { kind: "equals", value: "x" }, passed: false, message: "failed: equals" }], durationMs: 2 },
]

describe("EvalReport", () => {
  test("text marks pass/fail and summarizes", () => {
    const out = text(results)
    expect(out).toContain("PASS  a")
    expect(out).toContain("FAIL  b")
    expect(out).toContain("1/2 scenarios passed")
  })

  test("json is machine readable", () => {
    const parsed = JSON.parse(json(results))
    expect(parsed.passed).toBe(false)
    expect(parsed.scenarios[1].failedChecks).toEqual(["failed: equals"])
  })

  test("exit code follows overall pass", () => {
    expect(exitCode([results[0]!])).toBe(0)
    expect(exitCode(results)).toBe(1)
  })
})
