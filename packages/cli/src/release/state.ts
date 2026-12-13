import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import os from "node:os"
import type { ReleaseInstallState } from "./types"

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

export function releaseDir() { return path.join(dataHome(), "release") }
export function releaseStateFile() { return path.join(releaseDir(), "state.json") }
export function releaseHistoryFile() { return path.join(releaseDir(), "history.jsonl") }
export function releaseLockFile() { return path.join(releaseDir(), "install.lock") }
export function releaseBackupsDir() { return path.join(releaseDir(), "backups") }

function readJson<T>(file: string): T | undefined {
  try { return JSON.parse(readFileSync(file, "utf8")) as T } catch {}
}

function writeJsonAtomic(file: string, value: unknown) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + ".tmp-" + process.pid
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n")
  renameSync(tmp, file)
}

export function readReleaseState(): ReleaseInstallState {
  return readJson<ReleaseInstallState>(releaseStateFile()) ?? {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    status: "not-installed",
    history: [],
  }
}

export function writeReleaseState(state: ReleaseInstallState) {
  state.updatedAt = new Date().toISOString()
  writeJsonAtomic(releaseStateFile(), state)
}

export function appendReleaseHistory(entry: ReleaseInstallState["history"][number] & { action: any }) {
  const dir = releaseDir()
  mkdirSync(dir, { recursive: true })
  const line = JSON.stringify(entry) + "\n"
  const { appendFileSync } = require("node:fs") as typeof import("node:fs")
  appendFileSync(releaseHistoryFile(), line)
  const state = readReleaseState()
  state.history = [...(state.history ?? []).slice(-49), entry]
  if (entry.packageId) state.selectedPackageId = entry.packageId
  if (entry.action === "install" && entry.ok) {
    state.installedPackageId = entry.packageId
    state.installedVersion = entry.version
    state.status = "installed"
  } else if (entry.action === "plan") {
    state.status = state.installedPackageId ? state.status : "planned"
  } else if (entry.action === "rollback" && entry.ok) {
    state.status = "installed"
  } else if (!entry.ok && (entry.action === "install" || entry.action === "repair")) {
    state.status = "invalid"
  }
  writeReleaseState(state)
}

export function acquireReleaseLock(maxAgeMs = 30 * 60 * 1000) {
  const f = releaseLockFile()
  mkdirSync(path.dirname(f), { recursive: true })
  if (existsSync(f)) {
    try {
      const prev = readJson<{ pid?: number; at?: string }>(f)
      const age = prev?.at ? Date.now() - Date.parse(prev.at) : Number.POSITIVE_INFINITY
      const alive = prev?.pid && prev.pid !== process.pid ? (() => { try { process.kill(prev.pid, 0); return true } catch { return false } })() : false
      if (alive && age < maxAgeMs) return undefined
      rmSync(f, { force: true })
    } catch { try { rmSync(f, { force: true }) } catch {} }
  }
  writeFileSync(f, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + "\n")
  return () => {
    try {
      const cur = readJson<{ pid?: number }>(f)
      if (!cur?.pid || cur.pid === process.pid) rmSync(f, { force: true })
    } catch { try { rmSync(f, { force: true }) } catch {} }
  }
}
