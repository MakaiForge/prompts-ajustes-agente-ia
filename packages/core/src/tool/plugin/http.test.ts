import { describe, expect, test } from "bun:test"
import { requestHttp } from "./http"
describe("http", () => {
  test("rejeita url sem http", async () => { expect((await requestHttp({ url: "ftp://x" })).ok).toBe(false) })
  test("GET servidor local", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("ola", { headers: { "x-t": "1" } }) })
    try {
      const r = await requestHttp({ url: `http://127.0.0.1:${server.port}/` })
      expect(r.ok).toBe(true)
      expect(r.status).toBe(200)
      expect(r.body).toBe("ola")
      expect(r.headers?.["x-t"]).toBe("1")
    } finally { server.stop(true) }
  })
  test("trunca body", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("abcdefghij") })
    try { const r = await requestHttp({ url: `http://127.0.0.1:${server.port}/`, maxBytes: 4 }); expect(r.body).toBe("abcd"); expect(r.truncated).toBe(true) } finally { server.stop(true) }
  })
})