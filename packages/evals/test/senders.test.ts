import { afterEach, describe, expect, test } from "bun:test"
import { make } from "../src/senders/openai-compatible.js"

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

function stubFetch(handler: (url: string, init: RequestInit) => Response) {
  const calls: Array<{ url: string; init: RequestInit }> = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init: init ?? {} })
    return handler(url, init ?? {})
  }) as typeof fetch
  return calls
}

describe("OpenAiCompatibleSender", () => {
  test("posts to /chat/completions with the bearer token and returns string content", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ choices: [{ message: { content: "4" } }] }), { status: 200 }))
    const send = make({ baseUrl: "http://127.0.0.1:8080/v1/", model: "big-pickle", apiKey: "secret" })
    const output = await send({ prompt: "2+2?" })
    expect(output).toBe("4")
    expect(calls[0]?.url).toBe("http://127.0.0.1:8080/v1/chat/completions")
    const headers = calls[0]?.init.headers as Record<string, string>
    expect(headers.authorization).toBe("Bearer secret")
    const body = JSON.parse(String(calls[0]?.init.body))
    expect(body.model).toBe("big-pickle")
    expect(body.messages).toEqual([{ role: "user", content: "2+2?" }])
  })

  test("joins array content parts", async () => {
    stubFetch(() => new Response(JSON.stringify({ choices: [{ message: { content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] } }] }), { status: 200 }))
    const send = make({ baseUrl: "http://x/v1", model: "m" })
    expect(await send({ prompt: "p" })).toBe("ab")
  })

  test("a non-2xx response throws with the status and a scrubbed body", async () => {
    stubFetch(() => new Response("invalid key sk-abcdefghijklmnopqrstuvwxyz", { status: 401 }))
    const send = make({ baseUrl: "http://x/v1", model: "m" })
    const failure = (await send({ prompt: "p" }).catch((error: unknown) => error)) as Error
    expect(failure.message).toContain("HTTP 401")
    expect(failure.message).not.toContain("sk-abcdefghijklmnopqrstuvwxyz")
  })

  test("per-call model overrides the default", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }))
    const send = make({ baseUrl: "http://x/v1", model: "default" })
    await send({ prompt: "p", model: "override" })
    expect(JSON.parse(String(calls[0]?.init.body)).model).toBe("override")
  })
})
