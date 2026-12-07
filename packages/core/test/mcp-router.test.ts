import { describe, expect, it } from "bun:test"
import { McpFocus } from "@opencode/core/mcp/focus"
import { rankMcpSuggestions } from "@opencode/core/tool/plugin/mcp-router-format"

describe("MCP router", () => {
  it("keeps an idle prompt with no active servers", () => {
    const ranked = rankMcpSuggestions("oi", { budget: 16000 })
    expect(ranked.suggestions.filter((item) => item.selected)).toEqual([])
  })

  it("selects a heavy debugger when the prompt is about a crash", () => {
    const ranked = rankMcpSuggestions("depurar o crash com gdb", { budget: 16000 })
    expect(ranked.suggestions.filter((item) => item.selected).map((item) => item.server)).toContain("gdb")
  })

  it("routes translation prompts to traducao", () => {
    const ranked = rankMcpSuggestions("traduz isso para inglês", { budget: 16000 })
    expect(ranked.suggestions.filter((item) => item.selected).map((item) => item.server)).toContain("traducao")
  })

  it("denies every server outside the focus set", () => {
    const permissions = McpFocus.focusPermissions({
      catalog: [{ server: "a" }, { server: "b" }],
      keep: ["a"],
      permissions: [],
    })
    expect(permissions.length).toBe(1)
    expect(McpFocus.isRouterDeny(permissions[0], new Set(["b"]))).toBe(true)
    expect(McpFocus.isRouterDeny(permissions[0], new Set(["a"]))).toBe(false)
  })
})
