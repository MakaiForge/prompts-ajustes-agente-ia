import { Effect } from "effect"
import type { Agent } from "../../agent.js"
import type { Mcp } from "../../mcp/index.js"
import { McpLazy } from "../../mcp/lazy.js"
import { Permission } from "../../permission.js"
import type { Session } from "../../session.js"
import type { SessionSchema } from "../../session/schema.js"
import type { CatalogEntry } from "./mcp-router-format.js"
import { MCP_CONTEXT } from "./mcp-router-format.js"

const catalogOf = (servers: ReadonlyArray<Mcp.ServerInfo>): CatalogEntry[] =>
  servers.map((server) => {
    const name = server.name as string
    const profile = MCP_CONTEXT[name]
    return {
      server: name,
      status: server.status.status,
      ...(profile ? { summary: profile.summary, summaryWhen: profile.summarizeWhen } : {}),
      codemode: true,
    }
  })

export const makeContext = (services: {
  readonly sessions: Session.Interface
  readonly agents: Agent.Interface
  readonly mcp: Mcp.Interface
  readonly lazy: boolean
}) =>
  Effect.fn("McpRouterTools.context")(function* (input: {
    readonly sessionID: SessionSchema.ID
    readonly agent: Agent.ID
  }) {
    const [session, agent, serverList, tools] = yield* Effect.all(
      [services.sessions.get(input.sessionID), services.agents.get(input.agent), services.mcp.servers(), services.mcp.tools()],
      { concurrency: "unbounded" },
    )
    const catalog = catalogOf(serverList)
    // Modo preguiçoso (padrão): todo servidor começa negado e só entra no
    // prompt depois de `mcp_activate`. O seed é feito uma vez por servidor;
    // assim um activate que removeu o deny não é desfeito no próximo passo.
    // `mcp.lazy: false` restaura o comportamento antigo.
    let sessionPermissions = session.permissions ?? []
    let sessionMetadata = session.metadata
    if (services.lazy) {
      const servers = catalog.map((entry) => entry.server as string)
      const seeded = McpLazy.seededServers(sessionMetadata)
      const next = McpLazy.seedLazyOnce({ servers, permissions: sessionPermissions, seeded })
      if (next.permissions !== sessionPermissions) {
        sessionPermissions = next.permissions
        yield* services.sessions.setPermissions({ sessionID: input.sessionID, permissions: sessionPermissions })
      }
      const seededChanged =
        seeded.length !== next.seeded.length || seeded.some((server, index) => server !== next.seeded[index])
      if (seededChanged) {
        sessionMetadata = {
          ...(sessionMetadata ?? {}),
          [McpLazy.METADATA_KEY]: [...next.seeded],
        }
        yield* services.sessions.setMetadata({ sessionID: input.sessionID, metadata: sessionMetadata })
      }
    }
    const permissions = Permission.merge(agent?.permissions ?? [], sessionPermissions)
    return {
      session: {
        ...session,
        permissions: sessionPermissions,
        ...(sessionMetadata ? { metadata: sessionMetadata } : {}),
      },
      catalog,
      tools,
      permissions,
      canExecute: Permission.evaluate("execute", "*", permissions).effect !== "deny",
    }
  })
