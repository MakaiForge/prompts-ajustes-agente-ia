import { describe, expect, test } from "bun:test"
import { parse } from "../src/remote.js"

describe("SourceControlRemote.parse", () => {
  test("https with token strips the secret", () => {
    const remote = parse("https://x-access-token:ghp_secret@github.com/acme/widgets.git")
    expect(remote?.forge).toBe("github")
    expect(remote?.host).toBe("github.com")
    expect(remote?.owner).toBe("acme")
    expect(remote?.name).toBe("widgets")
    expect(remote?.webUrl).toBe("https://github.com/acme/widgets")
    expect(remote?.sanitized).not.toContain("secret")
    expect(remote?.sanitized).not.toContain("x-access-token")
  })

  test("scp-like ssh syntax", () => {
    const remote = parse("git@gitlab.com:group/sub/project.git")
    expect(remote?.forge).toBe("gitlab")
    expect(remote?.path).toBe("group/sub/project")
  })

  test("ssh url syntax", () => {
    const remote = parse("ssh://git@codeberg.org/owner/repo.git")
    expect(remote?.forge).toBe("forgejo")
    expect(remote?.host).toBe("codeberg.org")
  })

  test("azure devops", () => {
    const remote = parse("https://dev.azure.com/org/project/_git/repo")
    expect(remote?.forge).toBe("azure-devops")
    expect(remote?.owner).toBe("org")
  })

  test("unknown host is kept, not dropped", () => {
    const remote = parse("https://git.example.com/team/app.git")
    expect(remote?.forge).toBe("unknown")
    expect(remote?.webUrl).toBe("https://git.example.com/team/app")
  })

  test("garbage returns undefined", () => {
    expect(parse("not a url")).toBeUndefined()
  })
})
