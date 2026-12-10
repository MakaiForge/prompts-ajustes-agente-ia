export * as AcpRegistry from "./registry.js"

/**
 * Known ACP-capable coding agents.
 *
 * Every entry launches the agent in ACP mode over stdio. The flags are the
 * documented ones for each tool; a user can override the whole command in
 * config when a tool changes its flags.
 */
export interface AgentSpec {
  readonly id: string
  readonly label: string
  /** Program plus arguments that start the agent in ACP mode. */
  readonly command: readonly string[]
  /** Extra environment the agent needs to pick ACP. */
  readonly env?: Readonly<Record<string, string>>
  /** Link a user can open to set up or log in. */
  readonly docs?: string
}

export const specs: readonly AgentSpec[] = [
  {
    id: "opencode",
    label: "OpenCode",
    command: ["opencode", "acp"],
    docs: "https://opencode.ai/docs/cli",
  },
  {
    id: "claude-code",
    label: "Claude Code",
    command: ["npx", "-y", "@zed-industries/claude-code-acp"],
    docs: "https://github.com/zed-industries/claude-code-acp",
  },
  {
    id: "codex",
    label: "Codex",
    command: ["npx", "-y", "@zed-industries/codex-acp"],
    docs: "https://github.com/zed-industries/codex-acp",
  },
  {
    id: "gemini",
    label: "Gemini CLI",
    command: ["gemini", "--experimental-acp"],
    docs: "https://github.com/google-gemini/gemini-cli",
  },
  {
    id: "kimi",
    label: "Kimi Code",
    command: ["kimi", "acp"],
  },
  {
    id: "qwen",
    label: "Qwen Code",
    command: ["qwen", "--acp"],
  },
  {
    id: "grok",
    label: "Grok CLI",
    command: ["grok", "acp"],
  },
]

export function find(id: string): AgentSpec | undefined {
  return specs.find((spec) => spec.id === id)
}

/** True when the program of a spec is on PATH (checked with `which`/`where`). */
export async function installed(spec: AgentSpec, which: (program: string) => Promise<boolean>): Promise<boolean> {
  return which(spec.command[0] ?? "")
}
