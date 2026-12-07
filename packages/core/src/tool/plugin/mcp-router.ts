export * as McpRouterTools from "./mcp-router.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Agent } from "../../agent.js"
import type { Bus } from "../../bus.js"
import type { Config } from "../../config.js"
import type { Context } from "@opencode/plugin/effect/plugin"
import { McpEvent } from "@opencode/schema/mcp-event"
import type { Permission } from "@opencode/schema/permission"
import { Global } from "@opencode/util/global"
import { Effect, Schema } from "effect"
import fs from "node:fs/promises"
import path from "node:path"
import { Agent as AgentService } from "../../agent.js"
import { Bus as BusService } from "../../bus.js"
import { Config as ConfigService } from "../../config.js"
import { McpFocus } from "../../mcp/focus.js"
import { Mcp as McpServiceTag, type Mcp } from "../../mcp/index.js"
import { SessionSchema } from "../../session/schema.js"
import { Session as SessionServiceTag, type Session } from "../../session.js"
import { McpTool } from "../mcp.js"
import { makeContext } from "./mcp-router-context.js"
import {
  type CatalogEntry,
  FocusInput,
  MCP_CONTEXT,
  ServersInput,
  SuggestInput,
  cost,
  estimateTool,
  getMCPsForTopic,
  isActive,
  line,
  rankMcpSuggestions,
} from "./mcp-router-format.js"

interface RouterServices {
  readonly sessions: Session.Interface
  readonly agents: Agent.Interface
  readonly mcp: Mcp.Interface
  readonly bus: Bus.Interface
  readonly config: Config.Interface
}

const FocusSessionInput = Schema.Struct({
  sessionID: Schema.String.annotate({ description: "Session ID (ses...) to scope MCP focus state." }),
  keep: Schema.Array(Schema.String).annotate({ description: "MCP servers to keep active for this session." }),
  reason: Schema.optional(Schema.String),
})

const MCP_SESSION_DIR = path.join(Global.Path.state, "mcp-sessions")
const MCP_SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

const asFailure = (error: unknown) =>
  new ToolFailure({ message: error instanceof Error ? error.message : String(error) })

const asTool = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.matchEffect(effect, {
    onFailure: (error) => Effect.fail(asFailure(error)),
    onSuccess: (value) => Effect.succeed(value),
  })

const ignoreFailure = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.matchEffect(effect, {
    onFailure: () => Effect.void,
    onSuccess: () => Effect.void,
  })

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

async function sweepMcpSessions() {
  try {
    const now = Date.now()
    for (const entry of await fs.readdir(MCP_SESSION_DIR, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".json")) continue
      const file = path.join(MCP_SESSION_DIR, entry.name)
      try {
        const info = await fs.stat(file)
        if (now - info.mtimeMs > MCP_SESSION_MAX_AGE_MS) await fs.unlink(file)
      } catch {}
    }
  } catch {}
}

const mcpSessionFile = (sessionID: string) => path.join(MCP_SESSION_DIR, `${sessionID}.json`)
const readMcpSession = (sessionID: string) =>
  Effect.tryPromise(async () => {
    try {
      const raw = await fs.readFile(mcpSessionFile(sessionID), "utf8")
      return JSON.parse(raw) as { active?: string[]; disabled_manually?: string[] }
    } catch {
      return { active: [] as string[], disabled_manually: [] as string[] }
    }
  })
const writeMcpSession = (sessionID: string, data: { active: string[]; disabled_manually: string[] }) =>
  Effect.tryPromise(async () => {
    await fs.mkdir(MCP_SESSION_DIR, { recursive: true })
    await sweepMcpSessions()
    await fs.writeFile(mcpSessionFile(sessionID), JSON.stringify(data, null, 2))
  })

const selectionOf = (metadata: unknown): { keep?: string[] } => {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {}
  const value = (metadata as Record<string, unknown>).mcpSelection
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const keep = (value as Record<string, unknown>).keep
  return Array.isArray(keep) && keep.every((item) => typeof item === "string") ? { keep: keep as string[] } : {}
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item) => b.includes(item))

const wakeServers = (mcp: Mcp.Interface, servers: readonly string[], statuses: ReadonlyMap<string, string>) =>
  Effect.forEach(
    servers.filter((server) => {
      const status = statuses.get(server)
      return status === "disabled" || status === "failed"
    }),
    (server) => mcp.connect(server).pipe(Effect.catchTag("MCP.NotFoundError", () => Effect.void)),
    { discard: true },
  )

const applyFocus = (
  services: RouterServices,
  input: {
    readonly sessionID: SessionSchema.ID
    readonly catalog: ReadonlyArray<CatalogEntry>
    readonly keep: readonly string[]
    readonly deactivated: readonly string[]
    readonly permissions: Permission.Ruleset
    readonly metadata: unknown
    readonly reason?: string
    readonly stop?: boolean
  },
) =>
  asTool(
    Effect.gen(function* () {
      const config = ConfigService.latest(yield* services.config.entries(), "mcp")
      const lazy = config?.lazy !== false
      const next = McpFocus.focusPermissions({
        catalog: input.catalog,
        keep: input.keep,
        permissions: input.permissions,
      })
      yield* services.sessions.setPermissions({ sessionID: input.sessionID, permissions: next })
      yield* services.sessions.setMetadata({
        sessionID: input.sessionID,
        metadata: {
          ...((input.metadata as Record<string, unknown>) ?? {}),
          mcpSelection: {
            keep: [...input.keep],
            deactivated: [...input.deactivated],
            ...(input.reason === undefined ? {} : { reason: input.reason }),
            time: Date.now(),
          },
        },
      })

      yield* services.mcp.awaitStartup()
      const current = yield* services.mcp.servers()
      const statuses = new Map(current.map((server) => [server.name as string, server.status.status]))
      yield* wakeServers(services.mcp, [...input.keep], statuses)

      const stopped: string[] = []
      if (input.stop !== false && input.deactivated.length > 0) {
        const self = yield* services.sessions.get(input.sessionID)
        const others = (yield* services.sessions.list({})).data.filter(
          (session) =>
            session.id !== input.sessionID &&
            String(session.location.directory) === String(self.location.directory),
        )
        const inUse = McpFocus.inUseByOthers({
          servers: [...input.deactivated],
          selfID: input.sessionID,
          sessions: others.map((session) => ({
            id: session.id,
            permissions: session.permissions,
            metadata: session.metadata,
          })),
          lazy,
        })
        for (const server of input.deactivated) {
          if (inUse.has(server)) continue
          const status = statuses.get(server)
          if (status !== "connected" && status !== "failed") continue
          yield* services.mcp.disconnect(server).pipe(Effect.catchTag("MCP.NotFoundError", () => Effect.void))
          stopped.push(server)
        }
      }

      yield* services.bus.publish(McpEvent.SelectionChanged, {
        keep: [...input.keep],
        deactivated: [...input.deactivated],
        stopped,
        ...(input.reason === undefined ? {} : { reason: input.reason }),
      })
      return stopped
    }),
  )

const route = (
  services: RouterServices,
  input: { readonly sessionID: SessionSchema.ID; readonly text: string },
) =>
  ignoreFailure(
    Effect.gen(function* () {
      const settings = ConfigService.latest(yield* services.config.entries(), "mcp")
      if (settings?.router?.enabled === false || settings?.lazy === false) return
      yield* services.mcp.awaitStartup()
      const [session, serverList] = yield* Effect.all(
        [services.sessions.get(input.sessionID), services.mcp.servers()],
        { concurrency: "unbounded" },
      )
      const catalog = catalogOf(serverList)
      const ranked = rankMcpSuggestions(input.text, {
        allowed: catalog.map((entry) => entry.server),
        budget: settings?.autoBudget ?? settings?.router?.autoBudget ?? 16000,
      })
      const keep = ranked.suggestions.filter((item) => item.selected).map((item) => item.server)
      const previous = selectionOf(session.metadata).keep
      if (previous !== undefined && sameSet(previous, keep)) return
      const deactivated = catalog.map((entry) => entry.server).filter((server) => !keep.includes(server))
      yield* applyFocus(services, {
        sessionID: input.sessionID,
        catalog,
        keep,
        deactivated,
        permissions: session.permissions ?? [],
        metadata: session.metadata ?? {},
        reason: `auto:${ranked.intents.join(",") || "idle"}`,
      })
    }),
  )

export const Plugin = {
  id: "opencode.tool.mcp-router",
  effect: Effect.fn("McpRouterTools.Plugin")(function* (ctx: Context) {
    const sessions = yield* SessionServiceTag.Service
    const agents = yield* AgentService.Service
    const mcp = yield* McpServiceTag.Service
    const bus = yield* BusService.Service
    const config = yield* ConfigService.Service
    const services: RouterServices = { sessions, agents, mcp, bus, config }
    const lazy = ConfigService.latest(yield* config.entries(), "mcp")?.lazy !== false
    const context = makeContext({ sessions, agents, mcp, lazy })

    yield* ctx.session.hook("prompt", (event) =>
      route(services, { sessionID: event.sessionID as SessionSchema.ID, text: event.prompt.text ?? "" }),
    )

    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name: "mcp_status",
          options: { permission: "mcp_router", codemode: true },
          description:
            "List every configured MCP server with its active state, tool count and token cost. Use it before activating and after deactivating to confirm the tokens freed; an idle session should keep 0 active.",
          input: Schema.Struct({}),
          execute: (_input, tool) =>
            asTool(
              Effect.gen(function* () {
                const loaded = yield* context(tool)
                const activeRules = loaded.session.permissions ?? []
                const active = loaded.catalog.filter((entry) =>
                  isActive(entry.server, loaded.tools, activeRules, loaded.canExecute),
                )
                const total = active.reduce(
                  (sum, entry) =>
                    sum +
                    loaded.tools
                      .filter((item) => item.server === entry.server)
                      .reduce((count, item) => count + estimateTool(item), 0),
                  0,
                )
                const text = [
                  `MCP servers: ${active.length} of ${loaded.catalog.length} active, ~${cost(total)} tokens.`,
                  ...loaded.catalog.map((entry) =>
                    line(entry, loaded.tools, isActive(entry.server, loaded.tools, activeRules, loaded.canExecute)),
                  ),
                ].join("\n")
                return { content: [{ type: "text" as const, text }] }
              }),
            ),
        })

        editor.add({
          name: "mcp_activate",
          options: { permission: "mcp_router", codemode: true },
          description:
            "Load an MCP server's tools into this session. Activating adds these tools to every request until mcp_deactivate, so activate only what the current task needs; the tools appear from the next step.",
          input: ServersInput,
          execute: (input, tool) =>
            asTool(
              Effect.gen(function* () {
                const loaded = yield* context(tool)
                const known = new Set(loaded.catalog.map((entry) => entry.server as string))
                const unknown = input.servers.filter((server) => !known.has(server))
                if (unknown.length > 0)
                  return yield* Effect.fail(
                    new ToolFailure({
                      message: `Unknown MCP server(s): ${unknown.join(", ")}. Use mcp_status to list them.`,
                    }),
                  )
                const names = new Set(input.servers.map((server) => McpTool.namespace(server)))
                const next = (loaded.session.permissions ?? []).filter((rule) => !McpFocus.isRouterDeny(rule, names))
                yield* sessions.setPermissions({ sessionID: tool.sessionID, permissions: next })
                const current = yield* mcp.servers()
                yield* wakeServers(
                  mcp,
                  input.servers,
                  new Map(current.map((server) => [server.name as string, server.status.status])),
                )
                const keep = [...new Set([...(selectionOf(loaded.session.metadata).keep ?? []), ...input.servers])]
                yield* sessions.setMetadata({
                  sessionID: tool.sessionID,
                  metadata: {
                    ...((loaded.session.metadata as Record<string, unknown>) ?? {}),
                    mcpSelection: {
                      keep,
                      deactivated: [...known].filter((server) => !keep.includes(server)),
                      reason: "manual activation",
                      time: Date.now(),
                    },
                  },
                })
                const text = [
                  `Activated: ${input.servers.join(", ")}.`,
                  "The tools appear from the next step. Deactivate with mcp_deactivate as soon as the task ends; use mcp_status to see the new totals.",
                ].join("\n")
                return { content: [{ type: "text" as const, text }] }
              }),
            ),
        })

        editor.add({
          name: "mcp_deactivate",
          options: { permission: "mcp_router", codemode: true },
          description:
            "Unload an MCP server's tools from this session to free context tokens and stop its process when no other session is using it. Call it as soon as the task no longer needs the server; an idle session should keep 0 active.",
          input: ServersInput,
          execute: (input, tool) =>
            asTool(
              Effect.gen(function* () {
                yield* mcp.awaitStartup()
                const loaded = yield* context(tool)
                const known = new Set(loaded.catalog.map((entry) => entry.server as string))
                const unknown = input.servers.filter((server) => !known.has(server))
                if (unknown.length > 0)
                  return yield* Effect.fail(
                    new ToolFailure({
                      message: `Unknown MCP server(s): ${unknown.join(", ")}. Use mcp_status to list them.`,
                    }),
                  )
                const targets = [...new Set(input.servers)]
                const names = new Set(targets.map((server) => McpTool.namespace(server)))
                const kept = (loaded.session.permissions ?? []).filter((rule) => !McpFocus.isRouterDeny(rule, names))
                const next = [...kept, ...targets.map(McpFocus.routerDeny)]
                yield* sessions.setPermissions({ sessionID: tool.sessionID, permissions: next })
                const current = yield* mcp.servers()
                const statuses = new Map(current.map((server) => [server.name as string, server.status.status]))
                const self = loaded.session
                const others = (yield* sessions.list({})).data.filter(
                  (session) =>
                    session.id !== tool.sessionID &&
                    String(session.location.directory) === String(self.location.directory),
                )
                const inUse = McpFocus.inUseByOthers({
                  servers: targets,
                  selfID: tool.sessionID,
                  sessions: others.map((session) => ({
                    id: session.id,
                    permissions: session.permissions,
                    metadata: session.metadata,
                  })),
                  lazy,
                })
                const stopped: string[] = []
                for (const server of targets) {
                  if (inUse.has(server)) continue
                  const status = statuses.get(server)
                  if (status !== "connected" && status !== "failed") continue
                  yield* mcp.disconnect(server).pipe(Effect.catchTag("MCP.NotFoundError", () => Effect.void))
                  stopped.push(server)
                }
                const keep = [...known].filter(
                  (server) =>
                    !targets.includes(server) && !next.some((rule) => McpFocus.isRouterDeny(rule, new Set([server]))),
                )
                yield* sessions.setMetadata({
                  sessionID: tool.sessionID,
                  metadata: {
                    ...((self.metadata as Record<string, unknown>) ?? {}),
                    mcpSelection: {
                      keep,
                      deactivated: [...new Set([...(selectionOf(self.metadata).keep ?? []), ...targets])],
                      reason: "manual deactivation",
                      time: Date.now(),
                    },
                  },
                })
                const text = [
                  `Deactivated: ${targets.join(", ")}.`,
                  `Processes stopped: ${stopped.length > 0 ? stopped.join(", ") : "none"}.`,
                  "Their tools leave the request from the next step. Use mcp_status to confirm.",
                ].join("\n")
                return { content: [{ type: "text" as const, text }] }
              }),
            ),
        })

        editor.add({
          name: "mcp_focus",
          options: { permission: "mcp_router", codemode: true },
          description:
            "Choose the MCP servers for this conversation. Activates `keep`, deactivates every other server, and stops server processes that no other session is using. Call it at the start of a task before using MCP tools, and call it again with `keep: []` when the task ends to free tokens; use mcp_status first if unsure.",
          input: FocusInput,
          execute: (input, tool) =>
            asTool(
              Effect.gen(function* () {
                yield* mcp.awaitStartup()
                const loaded = yield* context(tool)
                const known = new Set(loaded.catalog.map((entry) => entry.server as string))
                const unknown = input.keep.filter((server) => !known.has(server))
                if (unknown.length > 0)
                  return yield* Effect.fail(
                    new ToolFailure({
                      message: `Unknown MCP server(s): ${unknown.join(", ")}. Use mcp_status to list them.`,
                    }),
                  )
                const keep = [...new Set(input.keep)]
                const deactivated = [...known].filter((server) => !keep.includes(server))
                const stopped = yield* applyFocus(services, {
                  sessionID: tool.sessionID,
                  catalog: loaded.catalog,
                  keep,
                  deactivated,
                  permissions: loaded.session.permissions ?? [],
                  metadata: loaded.session.metadata ?? {},
                  reason: input.reason,
                })
                const text = [
                  `Active MCPs for this conversation: ${keep.length > 0 ? keep.join(", ") : "none"}.`,
                  `Deactivated: ${deactivated.length > 0 ? deactivated.join(", ") : "none"}.`,
                  `Processes stopped: ${stopped.length > 0 ? stopped.join(", ") : "none"}.`,
                  input.reason ? `Reason: ${input.reason}` : undefined,
                ]
                  .filter((item): item is string => item !== undefined)
                  .join("\n")
                return { content: [{ type: "text" as const, text }] }
              }),
            ),
        })

        editor.add({
          name: "mcp_focus_session",
          options: { permission: "mcp_router", codemode: true },
          description:
            "Session-scoped MCP focus wrapper. Reads/writes <state>/mcp-sessions/<sessionID>.json and applies focus for the target session (defaults to current).",
          input: FocusSessionInput,
          execute: (input, tool) =>
            asTool(
              Effect.gen(function* () {
                const sid = (input.sessionID || tool.sessionID) as SessionSchema.ID
                const prev = yield* readMcpSession(sid).pipe(
                  Effect.orElseSucceed(() => ({ active: [] as string[], disabled_manually: [] as string[] })),
                )
                yield* writeMcpSession(sid, {
                  active: [...new Set(input.keep)],
                  disabled_manually: prev.disabled_manually ?? [],
                }).pipe(Effect.orElseSucceed(() => undefined))

                yield* mcp.awaitStartup()
                const loaded = yield* context(tool)
                const known = new Set(loaded.catalog.map((entry) => entry.server as string))
                const unknown = input.keep.filter((server) => !known.has(server))
                if (unknown.length > 0)
                  return yield* Effect.fail(
                    new ToolFailure({
                      message: `Unknown MCP server(s): ${unknown.join(", ")}. Use mcp_status to list them.`,
                    }),
                  )
                const keep = [...new Set(input.keep)]
                const deactivated = [...known].filter((server) => !keep.includes(server))
                const target = sid === tool.sessionID ? loaded.session : yield* sessions.get(sid)
                yield* applyFocus(services, {
                  sessionID: sid,
                  catalog: loaded.catalog,
                  keep,
                  deactivated,
                  permissions: target.permissions ?? [],
                  metadata: {
                    ...((target.metadata as Record<string, unknown>) ?? {}),
                    mcpSessionStateFile: mcpSessionFile(sid),
                  },
                  reason: input.reason,
                  stop: false,
                })
                const text = [
                  `mcp_focus_session: session=${sid}`,
                  `state: ${mcpSessionFile(sid)}`,
                  `active: ${keep.length ? keep.join(", ") : "none"}`,
                ].join("\n")
                return { content: [{ type: "text" as const, text }] }
              }),
            ),
        })

        editor.add({
          name: "mcp_suggest",
          options: { permission: "mcp_router", codemode: true },
          description:
            "Suggest relevant MCP servers based on topic. Use at the start of a task to quickly identify which MCPs are relevant.",
          input: SuggestInput,
          execute: (input) =>
            Effect.sync(() => {
              const suggestions = getMCPsForTopic(input.topic)
              if (suggestions.length === 0) {
                return {
                  content: [
                    {
                      type: "text" as const,
                      text: `No relevant MCPs found for topic "${input.topic}".`,
                    },
                  ],
                }
              }

              const details = suggestions
                .map((server) => {
                  const info = MCP_CONTEXT[server as keyof typeof MCP_CONTEXT]
                  return `- ${server}: ${info?.summary ?? "No description"}\n  Activate when: ${info?.summarizeWhen ?? "Unknown"}`
                })
                .join("\n")

              return {
                content: [
                  {
                    type: "text" as const,
                    text: `MCPs relevant to "${input.topic}":\n\n${details}`,
                  },
                ],
              }
            }),
        })
      })
      .pipe(Effect.orDie)
  }),
}
