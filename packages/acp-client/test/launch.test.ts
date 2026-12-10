import { describe, expect, test } from "bun:test"
import { plan } from "../src/launch.js"
import { find } from "../src/registry.js"

describe("AcpLaunch.plan", () => {
  test("keeps argv as a list and merges env", () => {
    const spec = find("claude-code")!
    const launch = plan(spec, { cwd: "/tmp/work", env: { ANTHROPIC_API_KEY: "x" } })
    expect(launch.argv).toEqual([...spec.command])
    expect(Array.isArray(launch.argv)).toBe(true)
    expect(launch.cwd).toBe("/tmp/work")
    expect(launch.env.ANTHROPIC_API_KEY).toBe("x")
    expect(launch.env.PATH).toBe(process.env.PATH)
  })

  test("defaults cwd to the process directory", () => {
    expect(plan(find("opencode")!).cwd).toBe(process.cwd())
  })
})
