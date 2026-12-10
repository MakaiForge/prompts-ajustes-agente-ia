import { describe, expect, test } from "bun:test"
import { runAll } from "../src/runner.js"
import scenarios from "../scenarios/never-stop.eval.js"

// CI gate: the never-stop battery must stay green offline. The echo sender returns
// the prompt verbatim, so this asserts the scenarios' own wording/checks are sane and
// that the runner never crashes on a failing tool. Real model runs use senders/local.ts.
const echo = async ({ prompt }: { prompt: string }) => prompt

describe("never-stop eval battery (offline gate)", () => {
  test("every scenario passes with the echo sender", async () => {
    const results = await runAll(scenarios, echo, { concurrency: 4 })
    const failed = results.filter((result) => !result.passed)
    expect(failed.map((result) => result.name)).toEqual([])
    expect(results).toHaveLength(scenarios.length)
  })
})
