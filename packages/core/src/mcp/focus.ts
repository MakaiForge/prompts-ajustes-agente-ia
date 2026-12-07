export * as McpFocus from "./focus.js"

import type { Permission } from "@opencode/schema/permission"
import { McpTool } from "../tool/mcp.js"
import { McpLazy } from "./lazy.js"

export interface CatalogEntry {
  readonly server: string
}

export const routerDeny = (server: string): Permission.Rule => ({
  action: `${McpTool.namespace(server)}_*`,
  resource: "*",
  effect: "deny",
})

export const isRouterDeny = (rule: Permission.Rule, servers: ReadonlySet<string>) => {
  if (rule.effect !== "deny" || rule.resource !== "*" || !rule.action.endsWith("_*")) return false
  const namespace = rule.action.slice(0, -2)
  return [...servers].some((server) => McpTool.namespace(server) === namespace)
}

/** Keeps only `keep` visible; every other known server gets the router deny rule. */
export function focusPermissions(input: {
  readonly catalog: ReadonlyArray<CatalogEntry>
  readonly keep: ReadonlyArray<string>
  readonly permissions: Permission.Ruleset
}): Permission.Ruleset {
  const known = new Set(input.catalog.map((entry) => entry.server as string))
  const keepSet = new Set(input.keep)
  const base = input.permissions.filter((rule) => !isRouterDeny(rule, known))
  return [...base, ...input.catalog.filter((entry) => !keepSet.has(entry.server)).map((entry) => routerDeny(entry.server))]
}

export interface InUseSession {
  readonly id: string
  readonly permissions?: Permission.Ruleset
  readonly metadata?: unknown
}

/**
 * Servers another session besides `selfID` would currently use, considering lazy
 * mode. A session that has not seeded yet stays denied by default, so it does not
 * hold a server; an explicit `mcpSelection.keep` always counts as a real use.
 */
export function inUseByOthers(input: {
  readonly servers: ReadonlyArray<string>
  readonly selfID: string
  readonly sessions: ReadonlyArray<InUseSession>
  readonly lazy: boolean
}): Set<string> {
  const others = input.sessions.filter((session) => session.id !== input.selfID)
  const used = new Set<string>()
  for (const server of input.servers) {
    const denied = (session: InUseSession) =>
      (session.permissions ?? []).some((rule) => isRouterDeny(rule, new Set([server]))) ||
      (input.lazy && !McpLazy.seededServers(session.metadata).includes(server))
    if (others.some((session) => !denied(session))) used.add(server)
  }
  return used
}
