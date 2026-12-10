import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { downloadFile } from "./download"

describe("download", () => {
  test("rejeita url sem http", async () => {
    expect((await downloadFile({ url: "ftp://x" })).ok).toBe(false)
  })
  test("baixa arquivo local e salva", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("conteudo-do-arquivo", { headers: { "content-type": "text/plain" } }) })
    try {
      const dir = mkdtempSync(path.join(os.tmpdir(), "dl-"))
      const r = await downloadFile({ url: `http://127.0.0.1:${server.port}/foto.txt`, dir })
      expect(r.ok).toBe(true)
      expect(r.bytes).toBe(19)
      expect(r.contentType).toBe("text/plain")
      expect(readFileSync(r.path!, "utf8")).toBe("conteudo-do-arquivo")
    } finally { server.stop(true) }
  })
  test("nao sobrescreve por padrao (escolhe -1)", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("x") })
    try {
      const dir = mkdtempSync(path.join(os.tmpdir(), "dl-"))
      const a = await downloadFile({ url: `http://127.0.0.1:${server.port}/a.bin`, dir })
      const b = await downloadFile({ url: `http://127.0.0.1:${server.port}/a.bin`, dir })
      expect(a.path).not.toBe(b.path)
      expect(b.path!.endsWith("a-1.bin")).toBe(true)
    } finally { server.stop(true) }
  })

  test("bloqueia pagina de desafio anti-bot (nao salva como arquivo)", async () => {
    const challenge = '<html><head><title>Just a moment...</title></head><body><script src="/cdn-cgi/challenge-platform/x"></script>cf_chl</body></html>'
    const server = Bun.serve({ port: 0, fetch: () => new Response(challenge, { headers: { "content-type": "text/html" } }) })
    try {
      const dir = mkdtempSync(path.join(os.tmpdir(), "dl-"))
      const r = await downloadFile({ url: `http://127.0.0.1:${server.port}/x`, dir })
      expect(r.ok).toBe(false)
      expect(r.error).toContain("anti-bot")
    } finally { server.stop(true) }
  })
  test("aborta acima de maxBytes", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("0123456789") })
    try {
      const dir = mkdtempSync(path.join(os.tmpdir(), "dl-"))
      const r = await downloadFile({ url: `http://127.0.0.1:${server.port}/big.bin`, dir, maxBytes: 4 })
      expect(r.ok).toBe(false)
      expect(r.error).toContain("maxBytes")
    } finally { server.stop(true) }
  })
})
