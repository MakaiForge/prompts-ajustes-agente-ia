import fs from "node:fs/promises"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { McpIntelligence } from "./intelligence.js"

const dir = () => path.join(Global.Path.state, "mcp-intelligence")
const file = () => path.join(dir(), "registry.json")

export async function loadRegistry(): Promise<McpIntelligence.Registry> {
  try {
    const raw = await fs.readFile(file(), "utf8")
    const parsed = JSON.parse(raw)
    if (parsed && parsed.version === 1 && Array.isArray(parsed.servers)) return parsed as McpIntelligence.Registry
  } catch {}
  return McpIntelligence.emptyRegistry()
}

export async function saveRegistry(reg: McpIntelligence.Registry) {
  await fs.mkdir(dir(), { recursive: true })
  const tmp = file() + ".tmp"
  await fs.writeFile(tmp, JSON.stringify({ ...reg, updatedAt: Date.now() }, null, 2))
  await fs.rename(tmp, file())
}

export async function recordServers(servers: McpIntelligence.ServerMeta[]) {
  const reg = await loadRegistry()
  for (const s of servers) McpIntelligence.upsertServer(reg, s)
  await saveRegistry(reg)
  return reg
}

export async function recordToolResult(input: { server: string; tool: string; ok: boolean; ms?: number; intent?: string }) {
  const reg = await loadRegistry()
  const server = reg.servers.find(s => s.name === input.server || s.id === input.server)
  const tool = server?.tools.find(t => t.name === input.tool)
  if (tool) {
    if (input.ok) tool.successCount = (tool.successCount ?? 0) + 1
    else tool.failCount = (tool.failCount ?? 0) + 1
  }
  if (server) {
    server.usage = (server.usage ?? 0) + 1
    const total = (tool?.successCount ?? 0) + (tool?.failCount ?? 0)
    server.successRate = total ? (tool?.successCount ?? 0) / total : server.successRate
  }
  reg.metrics.executions++
  if (input.ok) reg.metrics.executionSuccess++
  await saveRegistry(reg)
  return reg
}
