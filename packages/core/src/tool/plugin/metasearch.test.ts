import { describe, expect, test } from "bun:test"
import { DEFAULT_INSTANCES, buildUrl, metasearch, parsePayload, resolveInstances } from "./metasearch"

describe("metasearch (4get)", () => {
  test("monta url com query, engine e extended", () => {
    const u = buildUrl({ query: "gatos", engine: "ddg", extendedSearch: true }, "http://x")
    expect(u).toBe("http://x/api/v1/web?s=gatos&scraper=ddg&extendedsearch=true")
  })
  test("pagina com npt", () => {
    expect(buildUrl({ pageToken: "abc" }, "http://x")).toBe("http://x/api/v1/web?npt=abc")
  })
  test("resolveInstances: env fixa uma, sem env usa default", () => {
    expect(resolveInstances({}, { FOURGET_BASE_URL: "https://pin/" })).toEqual(["https://pin"])
    expect(resolveInstances({})).toEqual(DEFAULT_INSTANCES.map((u) => u.replace(/\/+$/, "")))
  })
  test("parsePayload normaliza web[] e npt", () => {
    const p = parsePayload({ status: "ok", web: [{ title: "t", url: "https://e", snippet: "s" }], npt: "n2" })
    expect(p.results[0].url).toBe("https://e")
    expect(p.pageToken).toBe("n2")
  })
  test("exige query ou pageToken", async () => {
    const r = await metasearch({})
    expect(r.ok).toBe(false)
    expect(r.error).toContain("query is required")
  })
  test("consome 4get local ok", async () => {
    const server = Bun.serve({ port: 0, fetch: () => Response.json({ status: "ok", web: [{ title: "t", url: "https://e", snippet: "s" }] }) })
    try {
      const r = await metasearch({ query: "x", baseUrl: `http://127.0.0.1:${server.port}` })
      expect(r.ok).toBe(true)
      expect(r.results?.[0].url).toBe("https://e")
    } finally { server.stop(true) }
  })
  test("cai para a proxima instancia quando a primeira falha", async () => {
    const server = Bun.serve({ port: 0, fetch: () => Response.json({ status: "ok", web: [{ url: "https://ok" }] }) })
    try {
      const r = await metasearch({ query: "x", baseUrl: `http://127.0.0.1:1` })
      expect(r.ok).toBe(false)
      const r2 = await metasearch({ query: "x", baseUrl: `http://127.0.0.1:${server.port}` })
      expect(r2.ok).toBe(true)
    } finally { server.stop(true) }
  })
  test("propaga erro de status do 4get", async () => {
    const server = Bun.serve({ port: 0, fetch: () => Response.json({ status: "error", message: "pass required" }) })
    try {
      const r = await metasearch({ query: "x", baseUrl: `http://127.0.0.1:${server.port}` })
      expect(r.ok).toBe(false)
      expect(r.error).toContain("pass required")
    } finally { server.stop(true) }
  })
})
