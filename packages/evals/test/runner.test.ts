import { describe, expect, test } from "bun:test"
import { check, run, runAll } from "../src/runner.js"
import type { Scenario } from "../src/scenario.js"

const scenario = (name: string, prompt: string): Scenario => ({
  name,
  prompt,
  checks: [{ kind: "contains", value: prompt }],
})

describe("EvalRunner.check", () => {
  test("contains, case sensitivity and matches", async () => {
    expect((await check({ kind: "contains", value: "Abc" }, "xabcx")).passed).toBe(false)
    expect((await check({ kind: "contains", value: "Abc", caseInsensitive: true }, "xabcx")).passed).toBe(true)
    expect((await check({ kind: "matches", pattern: "\\d+" }, "abc123")).passed).toBe(true)
    expect((await check({ kind: "not-contains", value: "no" }, "yes")).passed).toBe(true)
    expect((await check({ kind: "equals", value: "same" }, "same")).passed).toBe(true)
  })

  test("an invalid regex is a failed check, not a throw", async () => {
    const result = await check({ kind: "matches", pattern: "(" }, "anything")
    expect(result.passed).toBe(false)
    expect(result.message).toContain("error")
  })

  test("custom checks can be async", async () => {
    const result = await check({ kind: "custom", name: "even length", run: async (output) => output.length % 2 === 0 }, "abcd")
    expect(result.passed).toBe(true)
  })
})

describe("EvalRunner.run", () => {
  test("passes when every check passes", async () => {
    const result = await run(scenario("ok", "hello"), async ({ prompt }) => prompt)
    expect(result.passed).toBe(true)
    expect(result.checks.every((check) => check.passed)).toBe(true)
  })

  test("a send error is captured with no checks run", async () => {
    const result = await run(scenario("boom", "hello"), async () => {
      throw new Error("provider down")
    })
    expect(result.passed).toBe(false)
    expect(result.error).toBe("provider down")
    expect(result.checks).toHaveLength(0)
  })

  test("a failing check fails the scenario", async () => {
    const result = await run(scenario("bad", "expected"), async () => "something else")
    expect(result.passed).toBe(false)
  })
})

describe("EvalRunner.runAll", () => {
  test("runs in order and honors the filter", async () => {
    const list = [scenario("a", "1"), scenario("b", "2"), scenario("c", "3")]
    const results = await runAll(list, async ({ prompt }) => prompt, {
      filter: (item) => item.name !== "b",
      concurrency: 2,
    })
    expect(results.map((result) => result.name)).toEqual(["a", "c"])
    expect(results.every((result) => result.passed)).toBe(true)
  })
})
