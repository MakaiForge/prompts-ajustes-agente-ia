import { describe, expect, test } from "bun:test"
import { Model } from "@opencode/core/model"
import { Provider } from "@opencode/core/provider"
import { SessionMessage } from "@opencode/core/session/message"
import * as MemoryAnchor from "@opencode/core/session/memory/manifest"
import { toLLMMessages } from "@opencode/core/session/runner/to-llm-message"
import { DateTime } from "effect"

const created = DateTime.makeUnsafe(0)
const model = Model.Ref.make({ id: Model.ID.make("model"), providerID: Provider.ID.make("provider") })
const id = (value: string) => SessionMessage.ID.make(`msg_${value}`)

describe("SessionMemory.Manifest", () => {
  test("empty manifest is valid and renders the anchor tags", () => {
    const manifest = MemoryAnchor.empty("ses_empty")
    expect(manifest.v).toBe(1)
    expect(manifest.sessionID).toBe("ses_empty")
    const out = MemoryAnchor.render(manifest)
    expect(out).toContain("<memory-anchor>")
    expect(out).toContain("</memory-anchor>")
  })

  test("merge dedupes, keeps completed todos done, and bounds collections", () => {
    const base = MemoryAnchor.empty("ses_merge")
    const merged = MemoryAnchor.merge(base, {
      rules: ["Never stop", "Never stop", "must verify"],
      files: ["/a", "/a", "/b"],
      todos: [{ id: "t", title: "Task", status: "done" }],
    })
    expect(merged.rules).toEqual(["Never stop", "must verify"])
    expect(merged.files).toEqual(["/a", "/b"])

    const regressed = MemoryAnchor.merge(merged, { todos: [{ id: "t", title: "Task", status: "pending" }] })
    expect(regressed.todos.find((todo) => todo.id === "t")?.status).toBe("done")

    const many = Array.from({ length: 200 }, (_, index) => `/f${index}`)
    expect(MemoryAnchor.merge(base, { files: many }).files.length).toBeLessThanOrEqual(80)
  })

  test("extract reads rules, tool errors, files and progress from real message shapes", () => {
    const messages = [
      { type: "user", id: "u1", text: "Never stop. Please fix it." },
      {
        type: "assistant",
        id: "a1",
        content: [
          {
            type: "tool",
            id: "tool1",
            name: "bash",
            state: { status: "error", input: { path: "/repo/x.ts" }, error: { message: "boom" } },
          },
          { type: "text", text: "Fixed the parser." },
        ],
      },
    ]
    const manifest = MemoryAnchor.extract("ses_extract", messages as any)
    expect(manifest.rules).toContain("Never stop. Please fix it.")
    expect(manifest.errors.some((error) => error.includes("boom"))).toBe(true)
    expect(manifest.files).toContain("/repo/x.ts")
    expect(manifest.progress).toContain("Fixed the parser.")
    expect(manifest.tools.some((tool) => tool.name === "bash" && tool.status === "error")).toBe(true)
  })

  test("extract accumulates across calls via the previous manifest", () => {
    const first = MemoryAnchor.extract("ses_acc", [{ type: "user", id: "u1", text: "Never stop." }] as any)
    const second = MemoryAnchor.extract(
      "ses_acc",
      [{ type: "user", id: "u2", text: "must verify." }] as any,
      first,
    )
    expect(second.rules).toEqual(["Never stop.", "must verify."])
  })

  test("render truncates to maxChars and keeps the closing tag", () => {
    const manifest = MemoryAnchor.empty("ses_trunc")
    manifest.rules = Array.from({ length: 50 }, (_, index) => `rule-${index}-${"x".repeat(50)}`)
    const out = MemoryAnchor.render(manifest, 500)
    expect(out.length).toBeLessThanOrEqual(560)
    expect(out).toContain("</memory-anchor>")
  })
})

describe("memory anchor context injection", () => {
  const anchor = (): MemoryAnchor.Manifest => {
    const manifest = MemoryAnchor.empty("ses_anchor")
    manifest.goal = "Ship the fork"
    manifest.rules = ["Never stop"]
    manifest.todos = [{ id: "t1", title: "Run tests", status: "done" }]
    manifest.files = ["packages/core/src/session/memory/manifest.ts"]
    return manifest
  }

  test("injects the persisted anchor into the checkpoint after the summary", () => {
    const compaction = SessionMessage.Compaction.make({
      id: id("anchor"),
      type: "compaction",
      status: "completed",
      reason: "auto",
      summary: "Earlier work",
      metadata: { memory_anchor: anchor() },
      time: { created },
    })
    const rendered = JSON.stringify(toLLMMessages([compaction], model))
    expect(rendered).toContain("Earlier work")
    expect(rendered).toContain("<memory-anchor>")
    expect(rendered).toContain("goal: Ship the fork")
    expect(rendered).toContain("Run tests")
    expect(rendered).toContain("packages/core/src/session/memory/manifest.ts")
    expect(rendered.indexOf("Earlier work")).toBeLessThan(rendered.indexOf("<memory-anchor>"))
  })

  test("ignores anchors from an unknown schema version", () => {
    const compaction = SessionMessage.Compaction.make({
      id: id("anchor-bad"),
      type: "compaction",
      status: "completed",
      reason: "auto",
      summary: "Earlier work",
      metadata: { memory_anchor: { v: 2, goal: "ignored" } },
      time: { created },
    })
    const rendered = JSON.stringify(toLLMMessages([compaction], model))
    expect(rendered).not.toContain("<memory-anchor>")
    expect(rendered).not.toContain("ignored")
  })
})
