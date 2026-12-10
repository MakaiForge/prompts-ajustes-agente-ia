import { describe, expect, test } from "bun:test"
import { open } from "../src/pull-request.js"
import { github } from "../src/definition.js"
import { parse } from "../src/remote.js"

describe("SourceControlPullRequest.open", () => {
  test("fails clearly without a token, before touching git", async () => {
    const saved = process.env.GITHUB_TOKEN
    delete process.env.GITHUB_TOKEN
    try {
      const remote = parse("https://github.com/acme/widgets.git")!
      const failure = await open({ remote, definition: github, head: "feature", base: "main", title: "t" }).catch(
        (error: unknown) => error as Error,
      )
      expect(failure).toBeInstanceOf(Error)
      expect((failure as Error).message).toContain("GITHUB_TOKEN")
    } finally {
      if (saved !== undefined) process.env.GITHUB_TOKEN = saved
    }
  })
})
