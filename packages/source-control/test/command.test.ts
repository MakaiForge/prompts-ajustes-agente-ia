import { describe, expect, test } from "bun:test"
import { exec, execOrThrow, ExecError } from "../src/command.js"

describe("SourceControlCommand.exec", () => {
  test("passes arguments literally, never through a shell", async () => {
    const result = await exec(["printf", "%s", "a; echo pwned"])
    expect(result.code).toBe(0)
    expect(result.stdout).toBe("a; echo pwned")
  })

  test("captures exit code and stderr", async () => {
    const result = await exec(["sh", "-c", "echo boom 1>&2; exit 3"])
    expect(result.code).toBe(3)
    expect(result.stderr).toContain("boom")
  })

  test("execOrThrow raises ExecError with the code", async () => {
    const failure = await execOrThrow(["sh", "-c", "exit 7"]).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ExecError)
    expect((failure as ExecError).code).toBe(7)
  })

  test("stdin is delivered", async () => {
    const result = await exec(["cat"], { stdin: "hello" })
    expect(result.stdout).toBe("hello")
  })

  test("env merges with the parent environment", async () => {
    const result = await exec(["sh", "-c", "printf %s \"$MAKAI_TEST_VAR:$PATH\""], { env: { MAKAI_TEST_VAR: "ok" } })
    expect(result.stdout.startsWith("ok:")).toBe(true)
  })
})
