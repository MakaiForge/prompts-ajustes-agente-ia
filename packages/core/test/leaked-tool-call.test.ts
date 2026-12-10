import { describe, expect, test } from "bun:test"
import { detect, nudge } from "../src/session/runner/leaked-tool-call.js"

const known = ["mcp_be6bdfe81ec4", "shell", "read"]

describe("LeakedToolCall.detect", () => {
  test("detects the real leaked call shape", () => {
    const text = '{"name":"mcp_be6bdfe81ec4","arguments":{"code":"const sh = await tools.shell({command: \"ls\"})"}}'
    const found = detect(text, known)
    expect(found?.name).toBe("mcp_be6bdfe81ec4")
    expect(found?.hasArguments).toBe(true)
  })

  test("ignores a name it does not know", () => {
    expect(detect('{"name":"does_not_exist","arguments":{}}', known)).toBeUndefined()
  })

  test("ignores a bare mention without an arguments object", () => {
    expect(detect('I will use {"name":"shell"} later.', known)?.hasArguments).toBe(false)
    expect(detect('The tool shell does something.', known)).toBeUndefined()
  })

  test("handles braces and quotes inside the arguments string", () => {
    const text = 'ok: {"name":"shell","arguments":{"command":"echo {nested} and quoted text"}} done'
    const found = detect(text, known)
    expect(found?.name).toBe("shell")
    expect(found?.hasArguments).toBe(true)
  })

  test("empty text or no tools never matches", () => {
    expect(detect("", known)).toBeUndefined()
    expect(detect('{"name":"shell","arguments":{}}', [])).toBeUndefined()
  })

  test("nudge names the tool and says it did not run", () => {
    const text = nudge({ name: "shell", hasArguments: true })
    expect(text).toContain("shell")
    expect(text.toLowerCase()).toContain("did not")
  })
})
