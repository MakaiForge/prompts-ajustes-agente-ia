import { describe, expect, test } from "bun:test"
import { find, installed, specs, type AgentSpec } from "../src/registry.js"

describe("AcpRegistry", () => {
  test("ids are unique", () => {
    const ids = specs.map((spec) => spec.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test("every spec has a program and no shell metacharacters", () => {
    for (const spec of specs) {
      expect(spec.command.length).toBeGreaterThan(0)
      for (const arg of spec.command) expect(arg).not.toMatch(/[;&|$`]/)
    }
  })

  test("find returns a known agent and undefined otherwise", () => {
    expect(find("opencode")?.label).toBe("OpenCode")
    expect(find("nope")).toBeUndefined()
  })

  test("installed delegates to the injected which", async () => {
    const spec = find("opencode") as AgentSpec
    const seen: string[] = []
    const yes = await installed(spec, async (program) => {
      seen.push(program)
      return true
    })
    expect(yes).toBe(true)
    expect(seen).toEqual(["opencode"])
  })
})
