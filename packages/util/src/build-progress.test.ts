import { describe, expect, test } from "bun:test"
import {
  classifyBuildLine,
  createBuildProgress,
  looksLikeBuildLog,
  stripAnsi,
  summarizeBuildLog,
} from "./build-progress.js"

describe("stripAnsi", () => {
  test("removes color escapes", () => {
    expect(stripAnsi("\x1b[33m[PLUGIN_TIMINGS]\x1b[0m ok")).toBe("[PLUGIN_TIMINGS] ok")
  })
})

describe("classifyBuildLine", () => {
  test("keeps a stage marker with its duration and stage name", () => {
    expect(classifyBuildLine("[build 11:35:03 +129.0s] cli-linux-x64: preparando assets do bootstrap")).toEqual({
      kind: "stage",
      text: "cli-linux-x64: preparando assets do bootstrap",
      stage: "cli-linux-x64",
      seconds: 129,
    })
  })

  test("keeps a finished step with its own duration", () => {
    expect(
      classifyBuildLine("[build-makai] ok: bun test src/tool/plugin/ src/plugin/ (2.1s) [11:32:50 +2.2s]"),
    ).toEqual({
      kind: "step",
      text: "bun test src/tool/plugin/ src/plugin/",
      seconds: 2.1,
    })
  })

  test("a failed step is an error carrying the exit code", () => {
    expect(classifyBuildLine("[build-makai] FALHOU no passo: bun run build (exit 1)")).toMatchObject({
      kind: "error",
      text: "bun run build",
      exit: 1,
    })
  })

  test("the final exit marker", () => {
    expect(classifyBuildLine("BUILD_EXIT=0")).toEqual({ kind: "exit", text: "BUILD_EXIT=0", exit: 0 })
  })

  test("generic errors, warnings and completion lines", () => {
    expect(classifyBuildLine("src/a.ts(1,2): error TS2322: nope")?.kind).toBe("error")
    expect(classifyBuildLine("warning: something")?.kind).toBe("warning")
    expect(classifyBuildLine("[build-makai] concluido.")?.kind).toBe("done")
  })

  test("noise is dropped", () => {
    expect(classifyBy("  ✓ 5884 modules transformed.")).toBeUndefined()
    expect(classifyBy("")).toBeUndefined()
  })
})

const classifyBy = classifyBuildLine

describe("summarizeBuildLog", () => {
  test("plain output without markers summarizes to nothing", () => {
    expect(summarizeBuildLog("hello\nworld\n")).toBeUndefined()
  })

  test("only real build logs opt into summarization", () => {
    expect(looksLikeBuildLog("user output\nuser error\n")).toBe(false)
    expect(looksLikeBuildLog("[build-makai] ok: testes (2.1s)\n")).toBe(true)
    expect(looksLikeBuildLog("BUILD_EXIT=1\n")).toBe(true)
    expect(looksLikeBuildLog(Array.from({ length: 60 }, () => "line").join("\n"))).toBe(true)
  })

  test("keeps stages, steps, errors and the exit code", () => {
    const summary = summarizeBuildLog(
      [
        "[build-makai] ok: testes (2.1s)",
        "[build 11:35:03 +129.0s] cli-linux-x64: compilando",
        "src/a.ts(1,2): error TS2322: nope",
        "BUILD_EXIT=1",
      ].join("\n"),
    )
    expect(summary).toContain("exit 1")
    expect(summary).toContain("STAGE: cli-linux-x64: compilando (129s)")
    expect(summary).toContain("STEP: testes (2.1s)")
    expect(summary).toContain("ERROR: src/a.ts(1,2): error TS2322: nope")
  })

  test("a long run keeps head and tail with a count of what was left out", () => {
    const text = Array.from({ length: 100 }, (_, i) => `[build-makai] ok: passo ${i} (0.1s)`).join("\n")
    const summary = summarizeBuildLog(text, 10) ?? ""
    expect(summary).toContain("passo 0 ")
    expect(summary).toContain("passo 99 ")
    expect(summary).toContain("linhas omitidas")
  })
})

describe("createBuildProgress", () => {
  test("a line split across two reads is only counted once", () => {
    const progress = createBuildProgress()
    expect(progress.push("[build 11:35:03 +129.0s] cli-linux-x64: prep")).toEqual([])
    expect(progress.pending()).toBe("[build 11:35:03 +129.0s] cli-linux-x64: prep")
    const lines = progress.push("arando assets\n")
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ kind: "stage", seconds: 129 })
    expect(progress.pending()).toBe("")
  })

  test("tracks the exit code and flushes the last line", () => {
    const progress = createBuildProgress()
    progress.push("BUILD_EXIT=0\n")
    expect(progress.exitCode()).toBe(0)

    const final = createBuildProgress()
    final.push("BUILD_EXIT=2")
    expect(final.exitCode()).toBeUndefined()
    expect(final.flush()).toEqual([{ kind: "exit", text: "BUILD_EXIT=2", exit: 2 }])
    expect(final.exitCode()).toBe(2)
  })

  test("keeps order across many lines and drops noise", () => {
    const progress = createBuildProgress()
    const lines = progress.push(
      [
        "[build-makai] ok: a (0.1s)",
        "random noise output",
        "[build-makai] ok: b (2.0s)",
        "[build 11:32:50 +2.2s] cli-linux-x64: compilando",
        "BUILD_EXIT=1",
      ].join("\n") + "\n",
    )
    expect(lines.map((line) => line.kind)).toEqual(["step", "step", "stage", "exit"])
  })
})
