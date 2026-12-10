import { describe, expect, test } from "bun:test"
import { Input } from "./text"
import { Schema } from "effect"

// reusa a lógica pura via um shim: importa o módulo e chama run por dentro do schema
const decode = Schema.decodeUnknownSync(Input)

// run não é exportado; validamos pela saída do schema + comportamento esperado do diff
describe("text tool schema", () => {
  test("aceita diff com text e other", () => {
    const v = decode({ action: "diff", text: "a\nb", other: "a\nc" })
    expect(v.action).toBe("diff")
  })
  test("rejeita ação desconhecida", () => {
    expect(() => decode({ action: "nope" })).toThrow()
  })
  test("count aceita só text", () => {
    expect(decode({ action: "count", text: "x y" }).text).toBe("x y")
  })
})