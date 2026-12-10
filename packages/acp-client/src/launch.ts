export * as AcpLaunch from "./launch.js"

import type { AgentSpec } from "./registry.js"

export interface LaunchOptions {
  /** Working directory the agent runs in. Defaults to the current directory. */
  readonly cwd?: string
  /** Extra environment on top of the current one (e.g. API keys). */
  readonly env?: Readonly<Record<string, string | undefined>>
}

export interface Launch {
  readonly argv: readonly string[]
  readonly env: Record<string, string | undefined>
  readonly cwd: string
}

/**
 * Builds the argv/env for a spec without spawning it, so it can be shown to the
 * user and tested. Never joined into a shell string.
 */
export function plan(spec: AgentSpec, options: LaunchOptions = {}): Launch {
  return {
    argv: [...spec.command],
    env: { ...process.env, ...spec.env, ...options.env },
    cwd: options.cwd ?? process.cwd(),
  }
}
