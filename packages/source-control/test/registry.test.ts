import { describe, expect, test } from "bun:test"
import { all } from "../src/definition.js"
import { resolve } from "../src/registry.js"

describe("SourceControlRegistry.resolve", () => {
  test("claims known hosts and subdomains", () => {
    expect(resolve("github.com", all)?.id).toBe("github")
    expect(resolve("api.github.com", all)?.id).toBe("github")
    expect(resolve("gitlab.com", all)?.id).toBe("gitlab")
  })

  test("host override wins for a self-hosted instance", () => {
    expect(resolve("git.acme.dev", all, { hostOverrides: { "git.acme.dev": "gitlab" } })?.id).toBe("gitlab")
  })

  test("unknown host resolves to nothing", () => {
    expect(resolve("example.com", all)).toBeUndefined()
  })
})
