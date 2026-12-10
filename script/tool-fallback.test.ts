import { describe, expect, test } from "bun:test"
import { comFallback } from "./tool-fallback.ts"

const espera = (ms: number, v: unknown) => () => new Promise((r) => setTimeout(() => r(v), ms))

describe("comFallback", () => {
  test("usa a próxima tool quando a primeira estoura o timeout", async () => {
    const r = await comFallback([
      { nome: "lenta", run: espera(200, "x"), timeoutMs: 30 },
      { nome: "rapida", run: async () => "ok" },
    ])
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.via).toBe("rapida")
  })

  test("trata resposta vazia como falha e tenta a seguinte", async () => {
    const r = await comFallback([
      { nome: "vazia", run: async () => "(no output)" },
      { nome: "boa", run: async () => "conteudo" },
    ])
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.via).toBe("boa")
  })

  test("sinaliza talvezExecutou para tool não-idempotente que deu timeout", async () => {
    const r = await comFallback([
      { nome: "escrita", run: espera(200, "z"), timeoutMs: 30, idempotente: false },
    ])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.talvezExecutou).toContain("escrita")
  })

  test("não marca talvezExecutou quando a tool é idempotente", async () => {
    const r = await comFallback([
      { nome: "leitura", run: espera(200, "z"), timeoutMs: 30 },
    ])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.talvezExecutou ?? []).toHaveLength(0)
  })

  test("aceitar customizado permite resultado vazio de propósito", async () => {
    const r = await comFallback([
      { nome: "ok-vazio", run: async () => "", aceitar: () => true },
    ])
    expect(r.ok).toBe(true)
  })

  test("registra o erro de todas as falhas", async () => {
    const r = await comFallback([
      { nome: "a", run: async () => { throw new Error("falhou a") } },
      { nome: "b", run: async () => null },
    ])
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.falhas).toHaveLength(2)
      expect(r.falhas[0].erro).toContain("falhou a")
    }
  })
})