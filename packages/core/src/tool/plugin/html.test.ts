import { describe, expect, test } from "bun:test"
import { run } from "./html"
describe("html", () => {
  test("escape/unescape", () => { const e = run({ action: "escape", text: '<a & "b">' }); expect(e.text).toBe('&lt;a &amp; &quot;b&quot;&gt;'); expect(run({ action: "unescape", text: e.text! }).text).toBe('<a & "b">') })
  test("stripTags", () => { expect(run({ action: "stripTags", text: "<p>oi <b>x</b></p>" }).text).toBe("oi x") })
  test("extractLinks", () => { expect(run({ action: "extractLinks", text: '<a href="/a">a</a><a href="/b">b</a>' }).links).toEqual(["/a", "/b"]) })
  test("extractText ignora script", () => { expect(run({ action: "extractText", text: "<p>oi</p><script>x</script>" }).text).toBe("oi") })
})