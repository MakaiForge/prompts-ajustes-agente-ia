#!/usr/bin/env bun
/**
 * GUARDRAIL: compaction invariants (Makai).
 *
 * Outro bot removeu parcialmente a integracao de compaction em compaction.ts.
 * Este guard falha build/test se os pontos criticos sumirem.
 * NAO REMOVER. Se mudar a arquitetura, ATUALIZE os checks junto com os testes.
 */
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const core = path.resolve(fileURLToPath(new URL("..", import.meta.url)))

const mustExist = [
  "src/session/compaction-manifest.ts",
  "src/session/compaction-compiler.ts",
  "src/session/compaction-recovery.ts",
  "src/session/memory/manifest.ts",
  "src/session/memory/index.ts",
  "test/compaction-manifest.test.ts",
  "test/compaction-compiler.test.ts",
  "test/compaction-recovery.test.ts",
  "test/compaction-simulation.test.ts",
  "test/compaction-v2.test.ts",
  "test/compaction-abcd.test.ts",
]

const mustContain: Array<{ file: string; needles: string[] }> = [
  {
    file: "src/session/compaction.ts",
    needles: [
      'import * as MemoryAnchor from "./memory/manifest.js"',
      'import { CompactionManifest } from "./compaction-manifest.js"',
      'import { CompactionCompiler } from "./compaction-compiler.js"',
      "const compiledMessages = (messages: ReadonlyArray<SessionMessage.Info>) =>",
      "opts?.compiled === false ? messages : compiledMessages(messages)",
      "const base = transcript(context, messages, opts)",
      "const compiledPrepared = trigger.reason === \"overflow\" ? yield* prepare(context, messages, budget, undefined, { compiled: true }) : prepared",
      "history: withoutTail(compiledPrepared.request, keepID),",
      "CompactionManifest.extract(sessionID, context.messages as any[])",
      "CompactionManifest.auditSummary(outcome.text)",
      "compaction_manifest: manifest, compaction_audit: audit, compaction_format: format",
      "const SUMMARY_TEMPLATE_V2 =",
      'buildPrompt = (update: boolean, legacy = false, jobs = false, format: "v1" | "v2" = "v1")',
      "memory_anchor: anchor",
    ],
  },
  {
    file: "src/session/runner/to-llm-message.ts",
    needles: [
      'import * as MemoryAnchor from "../memory/manifest.js"',
      'import { CompactionManifest } from "../compaction-manifest.js"',
      "MemoryAnchor.render(anchorMeta)",
      "CompactionManifest.render(manifestMeta)",
      "memory_anchor",
      "compaction_manifest",
    ],
  },
  {
    file: "src/tool/mcp.ts",
    needles: ["MAX_MCP_TEXT", "maybeOffload", "[truncated: full MCP output preserved"],
  },
  {
    file: "src/config/plugin/compaction.ts",
    needles: ["template: entry.info.compaction.template"],
  },
  {
    file: "../schema/src/config/compaction.ts",
    needles: ["template:" , '"v1"', '"v2"'],
  },
]

const errors: string[] = []
for (const rel of mustExist) {
  const p = path.join(core, rel)
  if (!existsSync(p)) errors.push("missing file: " + rel)
}
for (const item of mustContain) {
  const p = path.join(core, item.file)
  if (!existsSync(p)) {
    errors.push("missing file: " + item.file)
    continue
  }
  const text = readFileSync(p, "utf8")
  for (const needle of item.needles) {
    if (!text.includes(needle)) errors.push("missing in " + item.file + ": " + JSON.stringify(needle))
  }
}

if (errors.length) {
  console.error("[compaction-guard] FALHOU: integracao de compaction foi removida/quebrada.")
  console.error("[compaction-guard] Nao reverta. Restaure os pontos abaixo e rode os testes de compaction.")
  for (const e of errors) console.error(" - " + e)
  console.error("[compaction-guard] testes: cd packages/core && bun test test/compaction-v2.test.ts test/compaction-abcd.test.ts test/compaction-manifest.test.ts test/compaction-compiler.test.ts test/compaction-recovery.test.ts test/compaction-simulation.test.ts test/config/compaction.test.ts test/session-compact.test.ts test/session-compaction.test.ts test/session-native-compaction.test.ts")
  process.exit(1)
}

console.log("[compaction-guard] ok (" + mustExist.length + " files, " + mustContain.reduce((n, i) => n + i.needles.length, 0) + " invariants)")
