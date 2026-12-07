#!/usr/bin/env node
// mcp-audit.mjs — inventário real dos MCPs configurados.
//
// Lê mcp.servers do config, sobe cada servidor local habilitado, faz o
// handshake MCP (initialize -> notifications/initialized -> tools/list),
// grava dist/mcp-audit.json e compara com mcp-index.json.
//
// Uso:
//   node scripts/build/mcp-audit.mjs
//   node scripts/build/mcp-audit.mjs --only gf-tools,linux,system-tools
//   node scripts/build/mcp-audit.mjs --include-disabled
//   node scripts/build/mcp-audit.mjs --strict        # exit 1 se algum falhar
//   MCP_AUDIT_TIMEOUT_MS=40000 node scripts/build/mcp-audit.mjs

import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")
const CONFIG = process.env.MCP_AUDIT_CONFIG || path.join(ROOT, ".opencode", "opencode.jsonc")
const INDEX = process.env.MCP_AUDIT_INDEX || path.join(ROOT, ".opencode", "mcp-index.json")
const OUT = process.env.MCP_AUDIT_OUT || path.join(ROOT, "dist/mcp-audit.json")
const TIMEOUT = Number(process.env.MCP_AUDIT_TIMEOUT_MS || 30000)
const STRICT = process.argv.includes("--strict")
const INCLUDE_DISABLED = process.argv.includes("--include-disabled")
const ONLY = (() => {
  const i = process.argv.indexOf("--only")
  return i === -1 || !process.argv[i + 1] ? null : new Set(process.argv[i + 1].split(",").map((s) => s.trim()).filter(Boolean))
})()

const sha = (value) => createHash("sha256").update(value).digest("hex")

function loadJson(file) {
  const raw = fs.readFileSync(file, "utf8")
  return typeof Bun !== "undefined" && Bun.JSONC ? Bun.JSONC.parse(raw) : JSON.parse(raw)
}

function toolFingerprint(tools) {
  const normalized = tools
    .map((tool) => ({ name: tool.name, description: tool.description ?? "", inputSchema: tool.inputSchema ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { hash: sha(JSON.stringify(normalized)), names: normalized.map((tool) => tool.name) }
}

function runServer(name, cfg) {
  return new Promise((resolve) => {
    const started = Date.now()
    const command = Array.isArray(cfg.command) ? cfg.command : []
    const env = { ...process.env, ...(cfg.environment ?? {}) }
    const cwd = cfg.cwd || ROOT
    const result = { status: "failed", tools: 0, names: [], hash: null, ms: 0, error: null, stderr: "" }

    if (!command.length) {
      result.error = "sem command"
      result.ms = Date.now() - started
      return resolve(result)
    }

    let child
    try {
      child = spawn(command[0], command.slice(1), { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: true })
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error)
      result.ms = Date.now() - started
      return resolve(result)
    }

    let settled = false
    let buffer = Buffer.alloc(0)
    let initialized = false
    let timer

    const finish = (patch) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL")
      } catch {
        try { child.kill("SIGKILL") } catch {}
      }
      result.ms = Date.now() - started
      Object.assign(result, patch)
      if (result.error && result.stderr) result.error = `${result.error} | stderr: ${result.stderr.slice(-300)}`
      resolve(result)
    }

    const send = (message) => {
      try { child.stdin.write(JSON.stringify(message) + "\n") } catch (error) {
        finish({ error: `stdin: ${error instanceof Error ? error.message : String(error)}` })
      }
    }

    const onMessage = (message) => {
      if (!message || typeof message !== "object") return
      if (message.id === 1) {
        if (message.error) return finish({ error: `initialize: ${message.error.message ?? JSON.stringify(message.error)}` })
        if (initialized) return
        initialized = true
        send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} })
        send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
        return
      }
      if (message.id === 2) {
        if (message.error) return finish({ error: `tools/list: ${message.error.message ?? JSON.stringify(message.error)}` })
        const tools = Array.isArray(message.result?.tools) ? message.result.tools : []
        const { hash, names } = toolFingerprint(tools)
        return finish({ status: "ok", tools: tools.length, names, hash })
      }
    }

    const pump = () => {
      for (;;) {
        const headerEnd = buffer.indexOf("\r\n\r\n")
        if (headerEnd !== -1) {
          const header = buffer.slice(0, headerEnd).toString("latin1")
          const match = /content-length:\s*(\d+)/i.exec(header)
          if (match) {
            const length = Number(match[1])
            const start = headerEnd + 4
            if (buffer.length >= start + length) {
              const body = buffer.slice(start, start + length).toString("utf8")
              buffer = buffer.slice(start + length)
              try { onMessage(JSON.parse(body)) } catch {}
              continue
            }
            return
          }
        }
        const newline = buffer.indexOf("\n")
        if (newline === -1) return
        const line = buffer.slice(0, newline).toString("utf8").trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue
        try { onMessage(JSON.parse(line)) } catch {}
      }
    }

    child.stdout.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk])
      pump()
    })
    child.stderr.on("data", (chunk) => {
      result.stderr = (result.stderr + chunk.toString("utf8")).slice(-4000)
    })
    child.on("error", (error) => finish({ error: `spawn: ${error.message}` }))
    child.on("exit", (code, signal) => {
      finish({ error: `saiu antes do tools/list (code=${code ?? "-"}, signal=${signal ?? "-"})` })
    })

    timer = setTimeout(() => finish({ error: `timeout de ${TIMEOUT}ms` }), TIMEOUT)

    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "makai-mcp-audit", version: "0.1.0" },
      },
    })
  })
}

function compareIndex(servers, audit) {
  let index
  try { index = loadJson(INDEX) } catch { return { error: `mcp-index.json ilegível: ${INDEX}` } }
  const entries = index?.servers && typeof index.servers === "object" ? Object.keys(index.servers) : []
  const configured = Object.keys(servers)
  const alwaysOn = entries.filter((name) => index.servers[name]?.always_on)
  return {
    index_servers: entries.length,
    configured_servers: configured.length,
    missing_in_index: configured.filter((name) => !entries.includes(name)),
    extra_in_index: entries.filter((name) => !configured.includes(name)),
    always_on: alwaysOn,
    always_on_but_disabled: alwaysOn.filter((name) => servers[name]?.disabled),
    failed_but_always_on: alwaysOn.filter((name) => audit.servers[name]?.status === "failed"),
  }
}

async function main() {
  if (!fs.existsSync(CONFIG)) {
    console.error(`config não encontrado: ${CONFIG}`)
    process.exit(2)
  }

  const config = loadJson(CONFIG)
  const servers = config?.mcp?.servers && typeof config.mcp.servers === "object" ? config.mcp.servers : {}
  const selected = Object.entries(servers).filter(([name, cfg]) => {
    if (ONLY && !ONLY.has(name)) return false
    if (cfg?.disabled && !INCLUDE_DISABLED) return false
    return true
  })

  console.log(`[mcp-audit] config: ${CONFIG}`)
  console.log(`[mcp-audit] ${selected.length} servidor(es) local(is) para testar (timeout ${TIMEOUT}ms cada)`)

  const audit = { version: 1, generated_at: new Date().toISOString(), config: CONFIG, servers: {} }
  for (const [name, cfg] of selected) {
    const type = cfg?.type ?? "local"
    if (type !== "local") {
      audit.servers[name] = { status: "skipped", reason: `type=${type}`, tools: 0 }
      console.log(`  - ${name.padEnd(24)} SKIP (${type})`)
      continue
    }
    process.stdout.write(`  - ${name.padEnd(24)} ... `)
    const result = await runServer(name, cfg)
    audit.servers[name] = result
    console.log(result.status === "ok" ? `OK  ${result.tools} tools ${result.ms}ms` : `FAIL ${result.ms}ms — ${result.error}`)
  }

  audit.summary = {
    tested: selected.length,
    ok: Object.values(audit.servers).filter((s) => s.status === "ok").length,
    failed: Object.values(audit.servers).filter((s) => s.status === "failed").length,
    skipped: Object.values(audit.servers).filter((s) => s.status === "skipped").length,
    tools: Object.values(audit.servers).reduce((sum, s) => sum + (s.tools || 0), 0),
  }
  audit.index = compareIndex(servers, audit)

  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify(audit, null, 2) + "\n")
  console.log(`\n[mcp-audit] resumo: ${audit.summary.ok} ok, ${audit.summary.failed} falha(s), ${audit.summary.tools} tools`)
  console.log(`[mcp-audit] gravado: ${OUT}`)
  if (audit.index?.missing_in_index?.length) console.log(`[mcp-audit] fora do índice: ${audit.index.missing_in_index.join(", ")}`)
  if (audit.index?.always_on_but_disabled?.length) console.log(`[mcp-audit] always_on + disabled: ${audit.index.always_on_but_disabled.join(", ")}`)

  if (STRICT && audit.summary.failed > 0) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  process.exit(2)
})
