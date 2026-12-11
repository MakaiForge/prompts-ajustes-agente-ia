import { existsSync } from "node:fs"
import path from "node:path"

export type AgentLabStatus = {
  cwd: string
  isGitRepo: boolean
  branch?: string
  head?: string
  origin?: string
  remotes: string[]
  dirtyCount: number
  changes: string[]
  knowledge: { dir: string; exists: boolean; index: boolean; selector: boolean; agentsMd: boolean }
}

function git(cwd: string, args: string[]) {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", env: process.env })
  return { code: r.exitCode, out: new TextDecoder().decode(r.stdout).trim(), err: new TextDecoder().decode(r.stderr).trim() }
}

export function getAgentLabStatus(cwd = process.cwd()): AgentLabStatus {
  const configHome = process.env.MAKAICODE_CONFIG_DIR ?? process.env.OPENCODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(process.env.HOME ?? "", ".config"), "makai")
  const knowledge = path.join(configHome, "knowledge")
  const base: AgentLabStatus = {
    cwd,
    isGitRepo: false,
    remotes: [],
    dirtyCount: 0,
    changes: [],
    knowledge: {
      dir: knowledge,
      exists: existsSync(knowledge),
      index: existsSync(path.join(knowledge, "INDEX.md")),
      selector: existsSync(path.join(knowledge, "selector.md")),
      agentsMd: existsSync(path.join(configHome, "AGENTS.md")),
    },
  }
  const inside = git(cwd, ["rev-parse", "--is-inside-work-tree"])
  if (inside.code !== 0 || inside.out !== "true") return base
  const branch = git(cwd, ["branch", "--show-current"])
  const head = git(cwd, ["rev-parse", "--short", "HEAD"])
  const origin = git(cwd, ["remote", "get-url", "origin"])
  const remotes = git(cwd, ["remote", "-v"])
  const status = git(cwd, ["status", "--short"])
  const changes = status.out ? status.out.split(/\n/).filter(Boolean) : []
  return {
    ...base,
    isGitRepo: true,
    branch: branch.out || undefined,
    head: head.out || undefined,
    origin: origin.code === 0 ? origin.out : undefined,
    remotes: remotes.out ? remotes.out.split(/\n/).filter(Boolean).slice(0, 20) : [],
    dirtyCount: changes.length,
    changes: changes.slice(0, 50),
  }
}

export function getAgentLabLog(cwd = process.cwd(), limit = 10) {
  const r = git(cwd, ["log", "--oneline", `--max-count=${Math.max(1, Math.min(limit, 50))}`])
  if (r.code !== 0) return []
  return r.out ? r.out.split(/\n/).filter(Boolean) : []
}

export function getAgentLabDiffStat(cwd = process.cwd()) {
  const r = git(cwd, ["diff", "--stat", "--no-color"])
  if (r.code !== 0) return []
  return r.out ? r.out.split(/\n/).filter(Boolean).slice(0, 50) : []
}
