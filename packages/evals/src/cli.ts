#!/usr/bin/env bun
import { glob } from "node:fs/promises"
import path from "node:path"
import type { Scenario } from "./scenario.js"
import { runAll } from "./runner.js"
import { exitCode, text } from "./report.js"

/**
 * Runs scenario files against a `Send` chosen by `MAKAI_EVAL_SEND`.
 *
 * This CLI is deliberately offline by default: the built-in `echo` sender just
 * reflects the prompt, so scenarios can be developed and the runner tested
 * without a model. Wire a real sender (a model, an ACP agent) by exporting a
 * module that default-exports `Send` and pointing `MAKAI_EVAL_SEND` at it.
 */
async function loadSend(): Promise<(input: { prompt: string; model?: string }) => Promise<string>> {
  const target = process.env.MAKAI_EVAL_SEND
  if (!target) return async ({ prompt }) => prompt
  const mod = await import(path.resolve(target))
  if (typeof mod.default !== "function") throw new Error(`${target} must default-export a Send function`)
  return mod.default
}

const args = process.argv.slice(2)
const patterns = args.length > 0 ? args : ["scenarios/*.eval.ts"]
const scenarios: Scenario[] = []
for (const pattern of patterns) {
  for await (const file of glob(pattern)) {
    const mod = await import(path.resolve(file))
    const exported: unknown = mod.default ?? mod.scenario
    const list = Array.isArray(exported) ? exported : [exported]
    for (const scenario of list) if (scenario) scenarios.push(scenario as Scenario)
  }
}
if (scenarios.length === 0) {
  console.error("no scenarios matched:", patterns.join(", "))
  process.exit(2)
}
const results = await runAll(scenarios, await loadSend(), { concurrency: Number(process.env.MAKAI_EVAL_CONCURRENCY ?? 1) })
console.log(text(results))
process.exit(exitCode(results))
