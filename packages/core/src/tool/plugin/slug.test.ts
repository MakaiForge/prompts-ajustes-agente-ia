import { describe, expect, test } from "bun:test"
import { run } from "./slug"
describe("slug", () => {
  test("acentos e espacos", () => { expect(run({ text: "Olá, Mundo! ção" }).text).toBe("ola-mundo-cao") })
  test("separador custom", () => { expect(run({ text: "a b c", separator: "_" }).text).toBe("a_b_c") })
  test("sem lowercase", () => { expect(run({ text: "Hello", lowercase: false }).text).toBe("Hello") })
})