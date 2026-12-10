export * as AcpAgent from "./agent.js"

import {
  client,
  ndJsonStream,
  type Stream,
  type ActiveSessionMessage,
  type ClientContext,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type SessionUpdate,
} from "@agentclientprotocol/sdk"
import type { AgentSpec } from "./registry.js"
import { plan, type LaunchOptions } from "./launch.js"

export interface StartOptions extends LaunchOptions {
  /** Called for each streamed update (text chunks, tool calls, plans). */
  readonly onUpdate?: (update: SessionUpdate) => void
  /**
   * Called when the agent asks permission for a tool. Return an option id from
   * `request.options` to allow or reject, or nothing to reject by default.
   */
  readonly onPermission?: (request: RequestPermissionRequest) => Promise<string | undefined>
}

export interface Turn {
  readonly text: string
  readonly stopReason: string
}

export interface AgentSession {
  /** Runs one prompt turn and resolves when the agent stops. */
  readonly prompt: (input: string) => Promise<Turn>
  /** Ends the ACP session and kills the child process. */
  readonly close: () => Promise<void>
}

/**
 * Wraps a Bun child's stdin/stdout as an ACP stream.
 *
 * Bun's stdin is a FileSink, not a WritableStream, so it is adapted by hand; the
 * stdout pipe is already a web ReadableStream.
 */
export function stdioStream(
  input: { write(chunk: Uint8Array): unknown; flush?: () => unknown; end?: () => unknown },
  output: ReadableStream<Uint8Array>,
): Stream {
  const writable = new WritableStream<Uint8Array>({
    write: (chunk) => {
      input.write(chunk)
      input.flush?.()
    },
    close: () => {
      input.end?.()
    },
  })
  return ndJsonStream(writable, output)
}

/** Extracts plain text from a session update, ignoring tool and plan updates. */
function textOf(message: ActiveSessionMessage): string {
  if (message.kind !== "session_update") return ""
  const update = message.update
  if (update.sessionUpdate !== "agent_message_chunk") return ""
  const content = update.content
  if (content.type !== "text") return ""
  return content.text
}

/**
 * Spawns an ACP agent over stdio and opens one session in `cwd`.
 *
 * The child is spawned with an argv array (no shell), its stderr is inherited so
 * login prompts stay visible, and the ACP stream is the child's stdin/stdout.
 */
export async function start(spec: AgentSpec, options: StartOptions = {}): Promise<AgentSession> {
  const launch = plan(spec, options)
  const child = Bun.spawn([...launch.argv], {
    cwd: launch.cwd,
    env: launch.env,
    stdin: "pipe",
    stdout: "pipe",
    stderr: "inherit",
  })
  const stream = stdioStream(child.stdin, child.stdout)

  const app = client({ name: "makai" })
  app.onRequest("session/request_permission", async (ctx): Promise<RequestPermissionResponse> => {
    // Default is deny: a tool only runs when the caller explicitly picks an allow option.
    const optionId = options.onPermission ? await options.onPermission(ctx.params) : undefined
    const chosen = optionId ?? ctx.params.options.find((option) => option.kind === "reject_once")?.optionId
    if (!chosen) return { outcome: { outcome: "cancelled" } }
    return { outcome: { outcome: "selected", optionId: chosen } }
  })

  let session: import("@agentclientprotocol/sdk").ActiveSession | undefined
  const connected = new Promise<void>((resolve, reject) => {
    app
      .connectWith(stream, async (ctx: ClientContext) => {
        session = await ctx.buildSession(launch.cwd).start()
        resolve()
        await new Promise<void>((done) => {
          close = done
        })
      })
      .catch(reject)
  })
  let close: (() => void) | undefined
  await connected

  const active = session!
  return {
    prompt: async (input: string) => {
      const pending = active.prompt(input)
      let text = ""
      for (;;) {
        const message = await active.nextUpdate()
        if (message.kind === "stop") break
        if (options.onUpdate && message.kind === "session_update") options.onUpdate(message.update)
        text += textOf(message)
      }
      const response = await pending
      return { text, stopReason: response.stopReason }
    },
    close: async () => {
      active.dispose()
      close?.()
      child.kill()
      await child.exited
    },
  }
}
