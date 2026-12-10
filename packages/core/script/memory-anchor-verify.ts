#!/usr/bin/env bun
/**
 * Memory Anchor verifier (reproducible lab tool).
 *
 * Usage (run from packages/core):
 *   bun script/memory-anchor-verify.ts selftest
 *   bun script/memory-anchor-verify.ts e2e
 *   bun script/memory-anchor-verify.ts verify <anchor.json>
 *
 * verify accepts any of: a raw manifest, { memory_anchor }, or { metadata: { memory_anchor } }.
 */
import { readFileSync } from "node:fs"
import { Model } from "@opencode/core/model"
import { Provider } from "@opencode/core/provider"
import { SessionMessage } from "@opencode/core/session/message"
import { toLLMMessages } from "@opencode/core/session/runner/to-llm-message"
import * as MemoryAnchor from "@opencode/core/session/memory/manifest"
import { DateTime } from "effect"

const CAPS: Record<string, number> = {
  rules: 40, constraints: 40, decisions: 60, progress: 60, todos: 60, files: 80,
  tools: 80, skills: 60, errors: 60, next: 12, pointers: 120,
}

function validate(anchor: any): string[] {
  const errs: string[] = []
  if (!anchor || typeof anchor !== "object") return ["anchor is not an object"]
  if (anchor.v !== 1) errs.push(`v must be 1 (got ${JSON.stringify(anchor.v)})`)
  if (typeof anchor.sessionID !== "string" || !anchor.sessionID) errs.push("sessionID must be a non-empty string")
  if (typeof anchor.updatedAt !== "number") errs.push("updatedAt must be a number")
  if (typeof anchor.goal !== "string") errs.push("goal must be a string")
  for (const [key, cap] of Object.entries(CAPS)) {
    if (!Array.isArray(anchor[key])) { errs.push(`${key} must be an array`); continue }
    if (anchor[key].length > cap) errs.push(`${key} exceeds cap ${cap} (got ${anchor[key].length})`)
  }
  try {
    const out = MemoryAnchor.render(anchor)
    if (!out.startsWith("<memory-anchor>")) errs.push("render must start with <memory-anchor>")
    if (!out.includes("</memory-anchor>")) errs.push("render must keep the closing tag")
  } catch (error) {
    errs.push("render threw: " + (error instanceof Error ? error.message : String(error)))
  }
  return errs
}

function unwrap(data: any) {
  return data?.memory_anchor ?? data?.metadata?.memory_anchor ?? data
}

const sampleMessages = [
  { type: "user", id: "u1", text: "Never stop. must verify before release." },
  {
    type: "assistant",
    id: "a1",
    content: [
      { type: "tool", id: "t1", name: "bash", state: { status: "error", input: { path: "/repo/a.ts" }, error: { message: "boom" } } },
      { type: "text", text: "Fixed the parser." },
      { type: "tool", id: "t2", name: "edit", state: { status: "completed", input: { path: "/repo/b.ts" } } },
    ],
  },
]

function selftest(): string[] {
  const manifest = MemoryAnchor.extract("ses_selftest", sampleMessages as any)
  const accumulated = MemoryAnchor.extract("ses_selftest", [{ type: "user", id: "u2", text: "must ship." }] as any, manifest)
  const errs = validate(manifest)
  if (!manifest.rules.includes("Never stop. must verify before release.")) errs.push("rule not extracted")
  if (!manifest.errors.some((error) => error.includes("boom"))) errs.push("tool error not extracted")
  if (!manifest.files.includes("/repo/a.ts")) errs.push("file path not extracted")
  if (!manifest.progress.includes("Fixed the parser.")) errs.push("progress not extracted")
  if (!accumulated.rules.includes("must ship.")) errs.push("accumulation across extracts failed")
  console.log(MemoryAnchor.render(manifest))
  return errs
}

function e2e(): string[] {
  const errs: string[] = []
  const anchor = MemoryAnchor.extract("ses_e2e", sampleMessages as any)
  anchor.goal = "Ship the fork"
  anchor.todos = [{ id: "run-tests", title: "Run full test suite", status: "done", note: "8214 pass" }]
  anchor.next = ["build on operator order only"]
  errs.push(...validate(anchor))

  const model = Model.Ref.make({ id: Model.ID.make("model"), providerID: Provider.ID.make("provider") })
  const compaction = SessionMessage.Compaction.make({
    id: SessionMessage.ID.make("msg_e2e"),
    type: "compaction",
    status: "completed",
    reason: "auto",
    summary: "Earlier work: implemented engine.",
    metadata: { memory_anchor: anchor },
    time: { created: DateTime.makeUnsafe(0) },
  })
  const llm = toLLMMessages([compaction], model) as any[]
  const text = llm
    .map((message) => Array.isArray(message.content) ? message.content.map((part: any) => part?.text ?? "").join("\n") : String(message.content ?? ""))
    .join("\n")
  for (const needle of ["<memory-anchor>", "goal: Ship the fork", "Never stop", "boom", "/repo/a.ts", "Run full test suite", "</memory-anchor>"])
    if (!text.includes(needle)) errs.push("context missing: " + needle)
  const summaryIndex = text.indexOf("Earlier work: implemented engine.")
  const anchorIndex = text.indexOf("<memory-anchor>")
  if (summaryIndex < 0) errs.push("summary missing from context")
  if (!(summaryIndex >= 0 && anchorIndex > summaryIndex)) errs.push("anchor must be injected after the summary")

  const unknown = SessionMessage.Compaction.make({
    id: SessionMessage.ID.make("msg_bad"),
    type: "compaction",
    status: "completed",
    reason: "auto",
    summary: "Earlier work",
    metadata: { memory_anchor: { v: 2, goal: "ignored" } },
    time: { created: DateTime.makeUnsafe(0) },
  })
  if (JSON.stringify(toLLMMessages([unknown], model)).includes("<memory-anchor>")) errs.push("v=2 anchor must be ignored")

  console.log("--- rendered compaction context ---")
  console.log(text)
  return errs
}

const command = process.argv[2] ?? "selftest"
let errors: string[] = []
if (command === "selftest") errors = selftest()
else if (command === "e2e") errors = e2e()
else if (command === "verify") {
  const file = process.argv[3]
  if (!file) { console.error("usage: verify <anchor.json>"); process.exit(2) }
  const anchor = unwrap(JSON.parse(readFileSync(file, "utf8")))
  errors = validate(anchor)
  if (errors.length) console.error("invalid anchor: " + file)
  else console.log(MemoryAnchor.render(anchor))
} else {
  console.error("unknown command: " + command)
  process.exit(2)
}

if (errors.length) { console.error("\nFAIL: " + errors.join("; ")); process.exit(1) }
console.log("\nPASS " + command)
