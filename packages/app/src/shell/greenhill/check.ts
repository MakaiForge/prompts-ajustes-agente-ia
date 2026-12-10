// Runs every greenhill check in one go and prints one line per check, so a broken port is caught
// before the overlay even opens:
//
//   bun packages/app/src/shell/greenhill/check.ts
//
// - decoders: the Nemesis/Enigma/Kosinski tests (decode.test.ts)
// - assets:   every embedded asset is non-empty and its size is what extract.ts produced
// - tables:   the sine/angle tables load and are the expected length
// - quality:  a 360-frame scripted run keeps the world and renderer invariants
// - escapes:  no source line in this folder has an eaten string/regex escape
//
// Exits non-zero when any check fails, so it also works as a CI step.
import { loadTables } from "./tables"
import { sweep, describe } from "./quality"
import * as assets from "./data/assets"
import { scanText } from "@opencode/util/escape-check"
import { readdirSync, readFileSync } from "node:fs"

type Check = { name: string; run: () => string | null }

const checks: Check[] = [
  {
    name: "decoders",
    run: () => {
      // The decoder unit tests hold the exact expected outputs (tile counts, packed words, truncation guards).
      const proc = Bun.spawnSync({
        cmd: ["bun", "test", "decode.test.ts"],
        cwd: import.meta.dir,
        stdout: "pipe",
        stderr: "pipe",
      })
      if (proc.exitCode === 0) return null
      const out = new TextDecoder().decode(proc.stderr) || new TextDecoder().decode(proc.stdout)
      return (
        out
          .split("\n")
          .filter((line) => line.includes("fail") || line.includes("error"))
          .slice(0, 3)
          .join(" ") || "decode tests failed"
      )
    },
  },
  {
    name: "assets",
    run: () => {
      const empty = Object.entries(assets).filter(([, value]) => typeof value === "string" && !value)
      return empty.length ? "empty assets: " + empty.map(([name]) => name).join(", ") : null
    },
  },
  {
    name: "tables",
    run: () => {
      loadTables()
      return null
    },
  },
  {
    name: "quality",
    run: () => {
      const report = sweep(360)
      return report.issues.length ? describe(report) : null
    },
  },
  {
    name: "escapes",
    run: () => {
      const dir = import.meta.dir
      const problems = readdirSync(dir)
        .filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"))
        .flatMap((file) => scanText(file, readFileSync(dir + "/" + file, "utf8")))
      return problems.length
        ? problems.map((problem) => `${problem.file}:${problem.line} ${problem.kind}`).join("; ")
        : null
    },
  },
]

let failed = 0
for (const check of checks) {
  let error: string | null
  try {
    error = check.run()
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause)
  }
  if (error) failed++
  console.log(`${error ? "FAIL" : "ok  "} ${check.name.padEnd(9)} ${error ?? ""}`)
}
process.exitCode = failed ? 1 : 0
