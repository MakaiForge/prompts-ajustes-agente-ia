import { describe, expect, test } from "bun:test"
import { minifyCss, run } from "./css"
describe("css", () => {
  test("minify remove comentario e espacos", () => { expect(minifyCss("a { color : red ; }\n/* x */ b{ margin : 0 }" )).toBe("a{color:red}b{margin:0}") })
  test("extractSelectors", () => { expect(run({ action: "extractSelectors", text: "h1 { color:red } .x, .y { top:0 }" }).selectors).toEqual(["h1", ".x, .y"]) })
})