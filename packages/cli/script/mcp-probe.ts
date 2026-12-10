#!/usr/bin/env bun
// Sonda generica de MCP: funciona para QUALQUER servidor do catalogo de config.
// Uso: bun packages/cli/script/mcp-probe.ts [--config <opencode.jsonc>] [--only nome]
//      [--call <tool>] [--timeout ms] [--json]
// Para cada servidor: expande {env:...}, faz initialize + tools/list mantendo o stdin
// aberto, isola falhas (um servidor quebrado nao derruba os outros) e imprime um relatorio.
import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"

type Server = { command?: string[]; environment?: Record<string, string> }
type Result = { name: string; state: string; tools?: string[]; detail?: string }

const NL = String.fromCharCode(10)
const args = process.argv.slice(2)
const flag = (name: string) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const configPath = path.resolve(flag("--config") ?? ".opencode/opencode.jsonc")
const only = flag("--only")
const callTool = flag("--call")
const asJson = args.includes("--json")
const timeoutMs = Number(flag("--timeout") ?? 20000)

const defaults: Record<string, string> = {
  HOME: process.env.HOME ?? "",
  MAKAICODE_DATA_DIR: process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(process.env.HOME ?? "", ".local", "share"), "makai"),
  MAKAICODE_CONFIG_DIR: process.env.MAKAICODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(process.env.HOME ?? "", ".config"), "makai"),
}

function expand(value: string): string {
  let out = ""
  let rest = value
  while (true) {
    const start = rest.indexOf("{env:")
    const end = start < 0 ? -1 : rest.indexOf("}", start)
    if (start < 0 || end < 0) return out + rest
    const name = rest.slice(start + 5, end)
    out += rest.slice(0, start) + (defaults[name] ?? process.env[name] ?? "")
    rest = rest.slice(end + 1)
  }
}

const text = readFileSync(configPath, "utf8")
const clean = text.split(NL).filter((line) => !line.trimStart().startsWith("//")).join(NL)
const config = JSON.parse(clean)
const servers: Record<string, Server> = config?.mcp?.servers ?? {}

function probe(name: string, server: Server): Promise<Result> {
  return new Promise((resolve) => {
    const command = (server.command ?? []).map(expand)
    if (!command.length) {
      resolve({ name, state: "SEM-COMANDO" })
      return
    }
    const env: Record<string, string> = { ...(process.env as Record<string, string>), ...defaults }
    for (const [key, value] of Object.entries(server.environment ?? {})) env[key] = expand(value)
    const child = spawn(command[0]!, command.slice(1), { env, cwd: process.env.HOME })
    let buffer = ""
    let lastStderr = ""
    let tools: string[] | undefined
    let initialized = false
    let settled = false
    const finish = (state: string, detail?: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { child.kill() } catch {}
      resolve({ name, state, tools, detail: detail ?? (tools ? undefined : lastStderr.slice(0, 160)) })
    }
    const timer = setTimeout(() => finish(tools ? "OK (lento)" : "TIMEOUT"), timeoutMs)
    const send = (payload: unknown) => {
      try { child.stdin!.write(JSON.stringify(payload) + NL) } catch {}
    }
    child.on("error", (error) => finish("FALHA", error.message))
    child.on("exit", (code) => { if (!settled) finish(tools ? "OK" : "SAIU", "exit " + code) })
    child.stderr!.on("data", (chunk: Buffer) => {
      const lines = chunk.toString().split(NL).filter(Boolean)
      if (lines.length) lastStderr = lines[lines.length - 1]!
    })
    child.stdout!.on("data", (chunk: Buffer) => {
      buffer += chunk.toString()
      let index = buffer.indexOf(NL)
      while (index >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        index = buffer.indexOf(NL)
        if (!line) continue
        let message
        try { message = JSON.parse(line) } catch { continue }
        if (message.id === 1 && !initialized) {
          initialized = true
          send({ jsonrpc: "2.0", method: "notifications/initialized" })
          send({ jsonrpc: "2.0", id: 2, method: "tools/list" })
        } else if (message.id === 2) {
          tools = (message.result?.tools ?? []).map((tool: { name: string }) => tool.name)
          if (!callTool) finish("OK")
          else send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: callTool, arguments: {} } })
        } else if (message.id === 3) {
          finish("OK", JSON.stringify(message.result ?? message.error).slice(0, 300))
        }
      }
    })
    send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2026-07-28", capabilities: {}, clientInfo: { name: "mcp-probe", version: "0" } } })
  })
}

const names = Object.keys(servers).filter((name) => !only || name === only).sort()
const results: Result[] = []
for (const name of names) results.push(await probe(name, servers[name]!))
if (asJson) console.log(JSON.stringify(results, null, 2))
else for (const result of results) console.log(result.name.padEnd(26), result.state.padEnd(11), result.tools ? String(result.tools.length) + " tools" : "", result.detail ?? "")
process.exitCode = results.some((result) => !result.state.startsWith("OK")) ? 1 : 0
