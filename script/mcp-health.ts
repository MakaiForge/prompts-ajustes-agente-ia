#!/usr/bin/env bun
/**
 * MCP health: probe local servers with a real JSON-RPC initialize handshake and
 * toggle the "disabled" flag from observed behaviour.
 *
 *   status ok      -> enable (unless MAKAI_MCP_KEEP_DISABLED)
 *   status fail    -> disable (missing binary, extras exit 69, exit 126/127, not found)
 *   status unknown -> keep the current disabled value (e.g. slow start/timeout)
 *
 * Usage:
 *   bun script/mcp-health.ts            # apply
 *   bun script/mcp-health.ts --dry-run  # report only
 *   bun script/mcp-health.ts --json     # machine-readable
 *   MAKAI_MCP_KEEP_DISABLED="a,b" bun script/mcp-health.ts
 */
import { existsSync, readFileSync } from "node:fs"
import { spawn } from "node:child_process"
import os from "node:os"
import path from "node:path"

const repoRoot = path.resolve(import.meta.dirname, "..")
const projectConfig = path.join(repoRoot, ".opencode", "opencode.jsonc")
const configDir = process.env.MAKAICODE_CONFIG_DIR || path.join(repoRoot, "runtime", "config", "makai_coder")
const dryRun = process.argv.includes("--dry-run")
const asJson = process.argv.includes("--json")
const keepDisabled = new Set(
  (process.env.MAKAI_MCP_KEEP_DISABLED || "").split(",").map((s) => s.trim()).filter(Boolean),
)

const MISSING = /ausente|not found|inexistente|no such file|cannot open|command not found/i

function readConfig(p) {
  try { return Bun.JSONC.parse(readFileSync(p, "utf8")) } catch { return null }
}

function handshake(command, timeoutMs, environment) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(command[0], command.slice(1), { cwd: repoRoot, env: { ...process.env, ...environment }, stdio: ["pipe", "pipe", "pipe"] })
    } catch (e) {
      resolve({ status: "fail", reason: "spawn: " + e.message, out: "", err: "" })
      return
    }
    let out = ""
    let err = ""
    let finished = false
    const finish = (r) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      try { child.kill("SIGKILL") } catch {}
      r.out = out
      r.err = err
      resolve(r)
    }
    const timer = setTimeout(() => finish({ status: "unknown", reason: "timeout " + timeoutMs + "ms" }), timeoutMs)
    child.on("error", (e) => finish({ status: "fail", reason: "spawn error: " + e.message }))
    child.on("exit", (code) => finish({ status: "fail", reason: "exit " + code }))
    child.stderr.on("data", (d) => { err += d.toString() })
    child.stdout.on("data", (d) => {
      out += d.toString()
      for (const line of out.split("\n")) {
        const s = line.trim()
        if (s[0] !== "{") continue
        try {
          const msg = JSON.parse(s)
          if (msg && msg.id === 1 && (msg.result || msg.error)) {
            finish(msg.result
              ? { status: "ok", reason: "initialize ok", serverInfo: msg.result.serverInfo }
              : { status: "fail", reason: "initialize error" })
          }
        } catch {}
      }
    })
    const init = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "mcp-health", version: "1.0.0" },
      },
    })
    try { child.stdin.write(init + "\n") } catch {}
  })
}

// Configs can be symbolic ({env:MAKAICODE_DATA_DIR}/...), expanded by the config loader at
// runtime. Resolve the same variables here so the existence check sees the real path.
const ENV = { ...process.env, MAKAICODE_DATA_DIR: process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(process.env.HOME ?? os.homedir(), ".local", "share"), "makai"), MAKAICODE_CONFIG_DIR: process.env.MAKAICODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(process.env.HOME ?? os.homedir(), ".config"), "makai") }
function expand(value) {
  return typeof value === "string" ? value.replace(/\{env:([^}]+)\}/g, (_, name) => ENV[name] ?? "") : value
}

async function probe(server) {
  const command = Array.isArray(server.command) ? server.command.map(expand) : server.command
  if (!Array.isArray(command) || command.length === 0) return { status: "fail", reason: "sem command" }
  const bin = command[0]
  const target = command[1] || bin
  if (!existsSync(target) && !existsSync(bin)) return { status: "fail", reason: "binary ausente: " + target }
  const environment = Object.fromEntries(Object.entries(server.environment ?? {}).map(([k, v]) => [k, expand(v)]))
  const r = await handshake(command, 8000, environment)
  if (r.status === "ok") return r
  const combined = (r.out || "") + "\n" + (r.err || "")
  if (MISSING.test(combined)) {
    const line = combined.split("\n").find((l) => MISSING.test(l)) || ""
    return { status: "fail", reason: "output: " + line.trim() }
  }
  if (/exit (69|126|127)/.test(r.reason || "")) return { status: "fail", reason: r.reason }
  return r
}

const cfg = readConfig(projectConfig)
if (!cfg) {
  console.error("nao consegui ler " + projectConfig)
  process.exit(1)
}
const servers = (cfg.mcp && cfg.mcp.servers) || {}
const rows = []
let changed = 0

for (const name of Object.keys(servers)) {
  const server = servers[name]
  if (server.type === "remote" || !server.command) {
    rows.push({ name, action: "SKIP", status: "remote/sem command", reason: "" })
    continue
  }
  const r = await probe(server)
  let want
  if (r.status === "ok") want = !keepDisabled.has(name)
  else if (r.status === "fail") want = false
  else want = server.disabled !== true
  const current = server.disabled === true
  if (current !== !want) changed++
  server.disabled = !want
  rows.push({
    name,
    action: want ? "ON" : "OFF",
    status: r.status,
    reason: keepDisabled.has(name) && r.status === "ok" ? "ok (keep-disabled)" : r.reason,
  })
}

if (!dryRun) await Bun.write(projectConfig, JSON.stringify(cfg, null, 2) + "\n")

function driftReport() {
  const sources = [
    projectConfig,
    path.join(configDir, "makai.jsonc"),
    path.join(configDir, "opencode.jsonc"),
    path.join(process.env.XDG_CONFIG_HOME ?? path.join(process.env.HOME ?? os.homedir(), ".config"), "opencode", "opencode.jsonc"),
  ]
  const seen = {}
  const files = []
  for (const f of sources) {
    const c = readConfig(f)
    if (!c) continue
    const s = (c.mcp && c.mcp.servers) || {}
    const names = Object.keys(s)
    if (!names.length) continue
    files.push({ path: f.replace(repoRoot, "."), count: names.length })
    for (const n of names) {
      seen[n] = seen[n] || {}
      seen[n][f] = s[n].disabled === true
    }
  }
  const drift = []
  for (const n of Object.keys(seen)) {
    const states = Object.values(seen[n])
    if (states.length > 1 && states.some((v) => v === true) && states.some((v) => v === false)) drift.push(n)
  }
  return { files, drift }
}

const drift = driftReport()

if (asJson) {
  console.log(JSON.stringify({ rows, changed, dryRun, drift }, null, 2))
} else {
  for (const row of rows) {
    console.log(row.name.padEnd(22) + " " + row.action.padEnd(5) + " " + row.status + "  " + row.reason)
  }
  console.log("")
  console.log(changed + " alterado(s). " + (dryRun ? "dry-run: nada gravado" : "gravado em " + projectConfig.replace(repoRoot, ".")))
  console.log("")
  console.log("configs que definem MCP: " + (drift.files.map((f) => f.path + " (" + f.count + ")").join(", ") || "(nenhum)"))
  console.log(drift.drift.length ? "DRIFT (on em um, off em outro): " + drift.drift.join(", ") : "drift: nenhum")
}
