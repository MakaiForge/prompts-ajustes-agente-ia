import { describe, expect, test } from "bun:test"
import { compare, parse, run, satisfies } from "./semver"
describe("semver", () => {
  test("parse com prerelease e build", () => {
    expect(parse("1.2.3-beta.1+build5")).toEqual({ major: 1, minor: 2, patch: 3, prerelease: ["beta", "1"], build: ["build5"] })
  })
  test("parse invalido", () => {
    expect(parse("1.2")).toBeNull()
  })
  test("compare ordem", () => {
    expect(compare(parse("1.0.0")!, parse("2.0.0")!)).toBe(-1)
    expect(compare(parse("1.0.0")!, parse("1.0.0")!)).toBe(0)
  })
  test("prerelease menor que release", () => {
    expect(compare(parse("1.0.0-alpha")!, parse("1.0.0")!)).toBe(-1)
  })
  test("satisfies caret", () => {
    expect(satisfies(parse("1.2.5")!, "^1.2.3")).toBe(true)
    expect(satisfies(parse("2.0.0")!, "^1.2.3")).toBe(false)
  })
  test("satisfies tilde e comparadores", () => {
    expect(satisfies(parse("1.2.9")!, "~1.2.0")).toBe(true)
    expect(satisfies(parse("1.3.0")!, "~1.2.0")).toBe(false)
    expect(satisfies(parse("1.5.0")!, ">=1.0.0 <2.0.0")).toBe(true)
  })
  test("x-range", () => {
    expect(satisfies(parse("1.9.9")!, "1.x")).toBe(true)
  })
  test("inc", () => {
    expect(run({ action: "inc", version: "1.2.3", release: "minor" }).version).toBe("1.3.0")
    expect(run({ action: "inc", version: "1.2.3", release: "major" }).version).toBe("2.0.0")
  })
})
