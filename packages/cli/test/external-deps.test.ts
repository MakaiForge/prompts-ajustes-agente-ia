import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { loadExternalIndex, loadExternalManifest, validateManifest } from "../src/external-deps/manifest"
import { planExternalDeps, validateExternalDeps } from "../src/external-deps/manager"
import { readExternalState, upsertDepState } from "../src/external-deps/state"

const repo = path.resolve(import.meta.dir, "../../..")
const assetsRoot = path.join(repo, "packages/cli/assets")

describe("external deps manifests", () => {
  test("index and platform manifests parse and validate", () => {
    const index = loadExternalIndex(path.join(assetsRoot, "external-deps/index.json"))
    expect(index.kind).toBe("makai-external-deps-index")
    expect(index.packages.length).toBeGreaterThan(0)

    for (const name of ["manifest.linux-x64.json", "manifest.windows-x64.json"]) {
      const m = loadExternalManifest(path.join(assetsRoot, "external-deps", name))
      const v = validateManifest(m)
      expect(v.ok).toBe(true)
      expect(v.errors).toEqual([])
      // no fork payloads
      for (const dep of m.dependencies) {
        expect(dep.id).not.toContain("mcp-fork")
        expect(dep.install?.target ?? "").not.toContain("assets/mcps")
      }
    }
  })

  test("plan detects missing deps and validate records state", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "makai-extdeps-"))
    const old = process.env.MAKAICODE_DATA_DIR
    process.env.MAKAICODE_DATA_DIR = tmp
    try {
      const plan = planExternalDeps({ assetsRoot, dataHome: tmp })
      expect(plan.manifest).toBeTruthy()
      expect(plan.actions.length).toBeGreaterThan(0)
      expect(plan.actions.some((a) => a.action !== "skip")).toBe(true)

      const res = await validateExternalDeps({ assetsRoot, dataHome: tmp, skipCommands: true })
      expect(Object.keys(res.result).length).toBeGreaterThan(0)
      const state = readExternalState()
      expect(state.schemaVersion).toBe(1)
      expect(Object.keys(state.dependencies).length).toBeGreaterThan(0)

      // mark one valid and ensure plan can skip it
      const dep = plan.manifest!.dependencies[0]
      upsertDepState({ id: dep.id, version: dep.version, status: "valid", platform: plan.sys.platformKey, detail: "test" })
      if (dep.verify?.type === "file") {
        for (const v of dep.verify.values) {
          const p = path.join(tmp, v)
          fs.mkdirSync(path.dirname(p), { recursive: true })
          fs.writeFileSync(p, "ok")
        }
      }
      const plan2 = planExternalDeps({ assetsRoot, dataHome: tmp })
      const a2 = plan2.actions.find((a) => a.dep.id === dep.id)
      expect(a2?.action === "skip" || a2?.action === "repair" || a2?.action === "update").toBe(true)
    } finally {
      if (old === undefined) delete process.env.MAKAICODE_DATA_DIR
      else process.env.MAKAICODE_DATA_DIR = old
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("install dry-run does not mark delegated deps valid", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "makai-extdeps-"))
    const old = process.env.MAKAICODE_DATA_DIR
    process.env.MAKAICODE_DATA_DIR = tmp
    try {
      const { installExternalDeps } = await import("../src/external-deps/manager")
      const res = await installExternalDeps({ assetsRoot, dataHome: tmp, dryRun: true })
      // dry-run should not claim ok when nothing was actually validated as installed
      const state = readExternalState()
      const statuses = Object.values(state.dependencies).map((d) => d.status)
      // delegated/script/uv/none deps must not become "valid" just because install was invoked in dry-run
      expect(statuses.includes("valid")).toBe(false)
      expect(res.ok).toBe(false)

      // URL scheme guard is enforced in downloadFile (https-only).
    } finally {
      if (old === undefined) delete process.env.MAKAICODE_DATA_DIR
      else process.env.MAKAICODE_DATA_DIR = old
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("stale lock is recovered", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "makai-extdeps-"))
    const old = process.env.MAKAICODE_DATA_DIR
    process.env.MAKAICODE_DATA_DIR = tmp
    try {
      const { acquireExternalLock, externalLockFile } = await import("../src/external-deps/state")
      fs.mkdirSync(path.dirname(externalLockFile()), { recursive: true })
      fs.writeFileSync(externalLockFile(), JSON.stringify({ pid: 999999999, at: new Date(Date.now() - 3600_000).toISOString() }))
      const release = acquireExternalLock(1000)
      expect(typeof release).toBe("function")
      release?.()
      expect(fs.existsSync(externalLockFile())).toBe(false)
    } finally {
      if (old === undefined) delete process.env.MAKAICODE_DATA_DIR
      else process.env.MAKAICODE_DATA_DIR = old
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
