#!/usr/bin/env bun
/**
 * Knowledge-attached runner for the canonical Memory Anchor verifier.
 * The implementation lives at <repo>/packages/core/script/memory-anchor-verify.ts
 * (its imports only resolve from inside packages/core, so this wrapper locates the
 * repo root and execs that exact file with bun).
 *
 * Repo root resolution: $MAKAI_REPO, then upward from this file, then upward from cwd.
 * That lets the ~/.config/makai/knowledge copy work when invoked from the repo or with MAKAI_REPO.
 *
 * Usage (any cwd):
 *   bun run-anchor-verify.ts selftest
 *   bun run-anchor-verify.ts e2e
 *   bun run-anchor-verify.ts verify <anchor.json>
 */
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"

function repoRoot(starts: string[]): string {
  for (const start of starts) {
    let dir = start
    for (;;) {
      if (existsSync(join(dir, "packages/core/script/memory-anchor-verify.ts"))) return dir
      const parent = dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  }
  throw new Error(
    "repo root not found (packages/core/script/memory-anchor-verify.ts); run from inside the repo or set MAKAI_REPO",
  )
}

const starts = [process.env.MAKAI_REPO, import.meta.dir, process.cwd()].filter(
  (value): value is string => Boolean(value),
)
const repo = repoRoot(starts)
const script = join(repo, "packages/core/script/memory-anchor-verify.ts")
const result = Bun.spawnSync({
  cmd: ["bun", script, ...process.argv.slice(2)],
  cwd: join(repo, "packages/core"),
  stdout: "inherit",
  stderr: "inherit",
})
process.exit(result.exitCode ?? 1)
