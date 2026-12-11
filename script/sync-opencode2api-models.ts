#!/usr/bin/env bun
/**
 * Syncs opencode2api models into Makai config files.
 *
 * Usage:
 *   bun script/sync-opencode2api-models.ts [--url http://127.0.0.1:9090/v1] [--key-file <path>] [--dry-run]
 *
 * Updates providers.opencode2api.models in discovered config files, preserving JSONC formatting outside the models block.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const args = process.argv.slice(2)
const flag = (name: string, def?: string) => {
  const i = args.indexOf(name)
  if (i === -1) return def
  return args[i + 1] ?? def
}
const dry = args.includes("--dry-run")
const root = process.cwd()

function dataHome() {
  if (process.env.MAKAICODE_DATA_DIR) return process.env.MAKAICODE_DATA_DIR
  if (process.env.XDG_DATA_HOME) return path.join(process.env.XDG_DATA_HOME, "makai")
  if (process.platform === "win32") return path.join(process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming"), "makai")
  return path.join(os.homedir(), ".local", "share", "makai")
}

function readJson(file: string) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>
  } catch {
    return undefined
  }
}

const connection = readJson(path.join(dataHome(), "opencode2api", "connection.json"))
const url = (flag("--url") ?? process.env.OPENCODE2API_URL ?? (typeof connection?.api === "string" ? connection.api : "http://127.0.0.1:9090/v1")).replace(/\/+$/, "")
const keyFile = flag("--key-file") ?? "runtime/config/makai_coder/secrets/opencode2api.key"
const keyPath = path.isAbsolute(keyFile) ? keyFile : path.join(root, keyFile)
const key =
  (fs.existsSync(keyPath) ? fs.readFileSync(keyPath, "utf8").trim() : "") ||
  (process.env.OPENCODE2API_API_KEY ?? "") ||
  (typeof connection?.server_key === "string" ? connection.server_key : "")
if (!key) {
  console.error(`missing key: ${keyPath}`)
  process.exit(1)
}

type Model = { id: string; name?: string }
const res = await fetch(`${url}/models`, { headers: { Authorization: `Bearer ${key}` } })
if (!res.ok) {
  console.error(`GET ${url}/models -> ${res.status}`)
  process.exit(1)
}
const body = (await res.json()) as { data?: Model[] }
const models = (body.data ?? []).filter((m) => typeof m.id === "string" && m.id)
models.sort((a, b) => a.id.localeCompare(b.id))
if (!models.length) {
  console.error("no models returned")
  process.exit(1)
}

const block = models
  .map((m, i) => {
    const id = JSON.stringify(m.id)
    const name = JSON.stringify(m.name ?? m.id)
    const comma = i < models.length - 1 ? "," : ""
    return `        ${id}: {\n          "name": ${name}\n        }${comma}`
  })
  .join("\n")

const files = [
  "runtime/config/makai_coder/opencode.jsonc",
  "runtime/config/makai_coder/makai.jsonc",
  "packages/cli/assets/opencode-defaults/opencode.jsonc",
].map((f) => path.join(root, f))

let changed = 0
for (const file of files) {
  if (!fs.existsSync(file)) continue
  const text = fs.readFileSync(file, "utf8")
  // Match models block: capture up to models-close (6sp), provider-close (4sp), providers-close (2sp)
  const marker = /("opencode2api"\s*:\s*\{[\s\S]*?"models"\s*:\s*\{)([\s\S]*?)(\n[ \t]{6}\}\n[ \t]{4}\}\n[ \t]{2}\})/m
  const m = text.match(marker)
  if (!m) {
    console.log(`skip ${path.relative(root, file)} (no opencode2api.models block)`)
    continue
  }
  const next = text.replace(marker, `$1\n${block}$3`)
  if (next === text) {
    console.log(`ok ${path.relative(root, file)} (${models.length} models, unchanged)`)
    continue
  }
  if (!dry) fs.writeFileSync(file, next)
  changed++
  console.log(`${dry ? "would update" : "updated"} ${path.relative(root, file)} (${models.length} models)`)
}
console.log(`done: ${models.length} models from ${url}/models, ${changed} file(s) ${dry ? "would change" : "changed"}`)
