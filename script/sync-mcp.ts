import os from "node:os"
import path from "node:path"
import { existsSync } from "node:fs"

const sourcePath =
  process.env.MAKAI_MCP_SOURCE ??
  path.join(
    process.env.MAKAICODE_CONFIG_DIR ??
      path.join(process.env.MAKAICODE_PORTABLE_ROOT ?? path.resolve(import.meta.dirname, ".."), "runtime/config/makai_coder"),
    "makai.jsonc",
  )
if (!(await Bun.file(sourcePath).exists())) {
  console.error(`sync-mcp: source nao encontrado: ${sourcePath}\nDefina MAKAI_MCP_SOURCE=<arquivo.jsonc>`)
  process.exit(1)
}

const source = Bun.JSONC.parse(await Bun.file(sourcePath).text()) as Record<string, any>

const allowed = new Set([
  "type",
  "command",
  "cwd",
  "environment",
  "disabled",
  "codemode",
  "timeout",
  "protocol",
  "pool",
])

const defaultTimeout = { startup: 120_000, catalog: 120_000, execution: 600_000 }

function normalizeTimeout(value: unknown) {
  if (typeof value === "number") return { startup: value, catalog: value, execution: value }
  if (value && typeof value === "object") return value as Record<string, number>
  return defaultTimeout
}

const repoRoot = path.resolve(import.meta.dirname, "..")

const extrasHome =
  process.env.MAKAI_EXTRAS_HOME ??
  path.join(process.env.MAKAICODE_PORTABLE_ROOT ?? repoRoot, "runtime/tools/.local/share/makai_coder/extras")

function normalizeEnvironment(environment: unknown) {
  if (!environment || typeof environment !== "object") return environment
  return Object.fromEntries(
    Object.entries(environment as Record<string, string>).map(([key, value]) => [
      key,
      key === "MAKAICODE_EXTRAS_HOME" ? extrasHome : value,
    ]),
  )
}

function normalizeServer(name: string, server: Record<string, any>) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(server)) {
    if (!allowed.has(key)) continue
    out[key] = key === "environment" ? normalizeEnvironment(value) : value
  }
  const disableList = (process.env.MAKAI_MCP_DISABLED ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
  const enableOnly = (process.env.MAKAI_MCP_ENABLED ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
  out.disabled =
    server.disabled === true ||
    disableList.includes(name) ||
    (enableOnly.length > 0 && !enableOnly.includes(name))
  out.codemode = true
  out.protocol = "auto"
  out.pool = true
  out.timeout = normalizeTimeout(server.timeout)
  if (name === "aleph" || name === "gsd") {
    out.command = ["bash", path.join(repoRoot, "mcp-bin", `${name}-mcp.sh`)]
  }
  return out
}

const servers = Object.fromEntries(
  Object.entries(source.mcp?.servers ?? {}).map(([name, server]) => [
    name,
    normalizeServer(name, server as Record<string, any>),
  ]),
)

const configRoot = process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config")
const targets = [
  path.join(configRoot, "opencode", "opencode.jsonc"),
  path.join(os.homedir(), ".config", "opencode", "opencode.jsonc"),
  path.join(repoRoot, ".opencode", "opencode.jsonc"),
]

const stamp = new Date().toISOString().replace(/[:.]/g, "-")
for (const target of targets) {
  if (!(await Bun.file(target).exists())) continue
  const original = await Bun.file(target).text()
  const config = Bun.JSONC.parse(original) as Record<string, any>
  config.mcp = {
    ...(config.mcp ?? {}),
    timeout: defaultTimeout,
    lazy: true,
    autoBudget: 16000,
    router: { enabled: true, autoBudget: 16000 },
    servers,
  }
  await Bun.write(`${target}.bak-${stamp}`, original)
  await Bun.write(target, `${JSON.stringify(config, null, 2)}\n`)
  console.log(`${target}: ${Object.keys(servers).length} MCPs ativos`)
}
