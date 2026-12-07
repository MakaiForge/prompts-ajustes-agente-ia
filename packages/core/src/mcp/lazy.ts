export * as McpLazy from "./lazy.js"

import type { Permission } from "@opencode/schema/permission"
import { McpTool } from "../tool/mcp.js"

/** Chave de metadata que registra quais servidores já receberam o deny lazy. */
export const METADATA_KEY = "mcpLazySeeded"

/** Lê a lista de servidores já semeados de uma metadata de sessão. */
export function seededServers(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return []
  const value = (metadata as Record<string, unknown>)[METADATA_KEY]
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === "string")
}

/** Regras que deixam todos os servidores inativos até `mcp_activate` remover o deny. */
export function lazyRules(servers: readonly string[]): Permission.Ruleset {
  return servers.map((server) => ({
    action: `${McpTool.namespace(server)}_*`,
    resource: "*",
    effect: "deny" as const,
  }))
}

/**
 * Adds only the lazy denies still missing. Unlike a check for "any router deny",
 * this covers sessions that already have a deny for just one server.
 */
export function seedLazy(input: {
  readonly servers: readonly string[]
  readonly permissions: Permission.Ruleset
}): Permission.Ruleset {
  const denied = new Set(
    input.permissions
      .filter((rule) => rule.effect === "deny" && rule.resource === "*" && rule.action.endsWith("_*"))
      .map((rule) => rule.action.slice(0, -2)),
  )
  const missing = input.servers.filter((server) => !denied.has(McpTool.namespace(server)))
  return missing.length === 0 ? input.permissions : [...input.permissions, ...lazyRules(missing)]
}

/**
 * Semeia cada servidor uma única vez por sessão. Servidores já vistos não
 * recebem o deny de novo, então um `mcp_activate` que removeu a regra
 * continua ativo no próximo prompt.
 */
export function seedLazyOnce(input: {
  readonly servers: readonly string[]
  readonly permissions: Permission.Ruleset
  readonly seeded?: readonly string[]
}): { readonly permissions: Permission.Ruleset; readonly seeded: readonly string[] } {
  const seen = new Set(input.seeded ?? [])
  const fresh = input.servers.filter((server) => !seen.has(server))
  const permissions =
    fresh.length === 0 ? input.permissions : seedLazy({ servers: fresh, permissions: input.permissions })
  return { permissions, seeded: [...new Set(input.servers)] }
}
