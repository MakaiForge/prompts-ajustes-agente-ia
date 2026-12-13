import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import os from "node:os"
import type { BootstrapExternalState, DepState } from "./types"

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

export function externalDepsDir() {
  return path.join(dataHome(), "bootstrap")
}

export function externalStateFile() { return path.join(externalDepsDir(), "state.json") }
export function externalValidationFile() { return path.join(externalDepsDir(), "validation.json") }
export function externalLockFile() { return path.join(externalDepsDir(), "install.lock") }
export function externalMarkerFile() { return path.join(externalDepsDir(), "installation.valid") }
export function externalHistoryFile() { return path.join(externalDepsDir(), "history.jsonl") }

export function appendExternalHistory(entry: Record<string, unknown>) {
  const f = externalHistoryFile()
  mkdirSync(path.dirname(f), { recursive: true })
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n"
  const { appendFileSync } = require("node:fs") as typeof import("node:fs")
  appendFileSync(f, line)
}

function readJson<T>(file: string): T | undefined {
  try { return JSON.parse(readFileSync(file, "utf8")) as T } catch {}
}

function writeJsonAtomic(file: string, value: unknown) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + ".tmp-" + process.pid
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n")
  renameSync(tmp, file)
}

export function readExternalState(): BootstrapExternalState {
  return readJson<BootstrapExternalState>(externalStateFile()) ?? {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    dependencies: {},
  }
}

export function writeExternalState(state: BootstrapExternalState) {
  state.updatedAt = new Date().toISOString()
  writeJsonAtomic(externalStateFile(), state)
}

export function upsertDepState(dep: DepState) {
  const state = readExternalState()
  state.dependencies[dep.id] = { ...(state.dependencies[dep.id] ?? {}), ...dep }
  writeExternalState(state)
  return state.dependencies[dep.id]
}

export function readValidation() {
  return readJson<{ updatedAt: string; items: Record<string, DepState> }>(externalValidationFile()) ?? { updatedAt: "", items: {} }
}

export function writeValidation(items: Record<string, DepState>) {
  writeJsonAtomic(externalValidationFile(), { updatedAt: new Date().toISOString(), items })
}

export function acquireExternalLock(maxAgeMs = 30 * 60 * 1000) {
  const f = externalLockFile()
  mkdirSync(path.dirname(f), { recursive: true })
  if (existsSync(f)) {
    try {
      const prev = readJson<{ pid?: number; at?: string }>(f)
      const age = prev?.at ? Date.now() - Date.parse(prev.at) : Number.POSITIVE_INFINITY
      const alive = prev?.pid && prev.pid !== process.pid ? (() => { try { process.kill(prev.pid, 0); return true } catch { return false } })() : false
      if (alive && age < maxAgeMs) return undefined
      // stale/dead lock: recover
      rmSync(f, { force: true })
    } catch {
      try { rmSync(f, { force: true }) } catch {}
    }
  }
  writeFileSync(f, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + "\n")
  return () => {
    try {
      const cur = readJson<{ pid?: number }>(f)
      if (!cur?.pid || cur.pid === process.pid) rmSync(f, { force: true })
    } catch { try { rmSync(f, { force: true }) } catch {} }
  }
}

export function markInstallationValid(ok: boolean, detail?: string) {
  const f = externalMarkerFile()
  mkdirSync(path.dirname(f), { recursive: true })
  if (!ok) { try { rmSync(f, { force: true }) } catch {}; return }
  writeFileSync(f, JSON.stringify({ ok: true, at: new Date().toISOString(), detail: detail ?? "ok" }) + "\n")
}
