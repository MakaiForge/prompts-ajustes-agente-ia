import { describe, expect, test } from "bun:test"
import { Input, Output } from "./json.ts"
import { Schema } from "effect"

// Reimplementa o pipeline via schema para validar input/output sem subir o plugin.
const decodeIn = Schema.decodeUnknownSync(Input)
const encodeOut = Schema.encodeUnknownSync(Output)

describe("json tool", () => {
  test("valida input e output do schema", () => {
    const input = decodeIn({ action: "query", text: "{\"a\":1}", pointer: "/a" })
    expect(input.action).toBe("query")
    const out = encodeOut({ ok: true, value: 1 })
    expect(out.ok).toBe(true)
  })
})