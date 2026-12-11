import { existsSync } from "node:fs"
import path from "node:path"

export type AgentLabStatus = {
  cwd: string
  isGitRepo: boolean
  branch?: string
  head?: string
  origin?: string
  upstream?: string
  ahead?: number
  behind?: number
  remotes: string[]
  dirtyCount: number
  changes: string[]
  conflicts: string[]
  knowledge: { dir: string; exists: boolean; index: boolean; selector: boolean; agentsMd: boolean }
  guards: { safeForLocalWrite: boolean; safeForPush: boolean; issues: string[] }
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
    conflicts: [],
    knowledge: {
      dir: knowledge,
      exists: existsSync(knowledge),
      index: existsSync(path.join(knowledge, "INDEX.md")),
      selector: existsSync(path.join(knowledge, "selector.md")),
      agentsMd: existsSync(path.join(configHome, "AGENTS.md")),
    },
    guards: { safeForLocalWrite: false, safeForPush: false, issues: ["not a git repository"] },
  }
  const inside = git(cwd, ["rev-parse", "--is-inside-work-tree"])
  if (inside.code !== 0 || inside.out !== "true") return base
  const branch = git(cwd, ["branch", "--show-current"])
  const head = git(cwd, ["rev-parse", "--short", "HEAD"])
  const origin = git(cwd, ["remote", "get-url", "origin"])
  const remotes = git(cwd, ["remote", "-v"])
  const status = git(cwd, ["status", "--short"])
  const conflicts = git(cwd, ["diff", "--name-only", "--diff-filter=U"])
  const upstream = git(cwd, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"])
  const aheadBehind = git(cwd, ["rev-list", "--left-right", "--count", "@{upstream}...HEAD"])
  const changes = status.out ? status.out.split(/\n/).filter(Boolean) : []
  const conflictFiles = conflicts.out ? conflicts.out.split(/\n/).filter(Boolean) : []
  const ab = aheadBehind.code === 0 ? aheadBehind.out.split(/\s+/).map((n) => Number(n)) : []
  const issues: string[] = []
  if (conflictFiles.length > 0) issues.push("conflicts present")
  if (changes.length > 0) issues.push("working tree dirty")
  if (origin.code !== 0) issues.push("origin remote missing")
  if (upstream.code !== 0) issues.push("upstream missing")
  return {
    ...base,
    isGitRepo: true,
    branch: branch.out || undefined,
    head: head.out || undefined,
    origin: origin.code === 0 ? origin.out : undefined,
    upstream: upstream.code === 0 ? upstream.out : undefined,
    behind: Number.isFinite(ab[0]) ? ab[0] : undefined,
    ahead: Number.isFinite(ab[1]) ? ab[1] : undefined,
    remotes: remotes.out ? remotes.out.split(/\n/).filter(Boolean).slice(0, 20) : [],
    dirtyCount: changes.length,
    changes: changes.slice(0, 50),
    conflicts: conflictFiles.slice(0, 50),
    guards: {
      safeForLocalWrite: conflictFiles.length === 0,
      safeForPush: conflictFiles.length === 0 && origin.code === 0,
      issues,
    },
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

export type AgentLabWriteResult = { ok: boolean; message: string; stdout?: string; stderr?: string }

function validateBranchName(name: string) {
  return /^[A-Za-z0-9._\/-]+$/.test(name) && !name.includes("..") && !name.startsWith("-") && !name.endsWith(".lock")
}

export function createLocalBranch(cwd: string, name: string, opts: { confirm: boolean; checkout?: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateBranchName(name)) return { ok: false, message: "nome de branch inválido" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.conflicts.length > 0) return { ok: false, message: "conflitos presentes; resolva antes de operar" }
  const args = opts.checkout ? ["checkout", "-b", name] : ["branch", name]
  const r = git(cwd, args)
  if (r.code !== 0) return { ok: false, message: "falha ao criar branch", stdout: r.out, stderr: r.err }
  return { ok: true, message: `branch criada: ${name}`, stdout: r.out, stderr: r.err }
}

export function commitLocal(cwd: string, message: string, opts: { confirm: boolean; all?: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  const msg = message.trim()
  if (!msg) return { ok: false, message: "mensagem de commit obrigatória" }
  if (msg.startsWith("-")) return { ok: false, message: "mensagem de commit inválida" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.conflicts.length > 0) return { ok: false, message: "conflitos presentes; resolva antes de commitar" }
  if (!opts.all) {
    const staged = git(cwd, ["diff", "--cached", "--name-only"])
    if (staged.code !== 0) return { ok: false, message: "falha ao verificar staged", stderr: staged.err }
    if (!staged.out.trim()) return { ok: false, message: "nada staged para commit (use --all explicitamente se desejar)" }
  } else {
    if (s.dirtyCount === 0) return { ok: false, message: "nenhuma alteração para commit" }
  }
  const args = opts.all ? ["commit", "-am", msg] : ["commit", "-m", msg]
  const r = git(cwd, args)
  if (r.code !== 0) return { ok: false, message: "falha ao criar commit", stdout: r.out, stderr: r.err }
  return { ok: true, message: "commit criado", stdout: r.out, stderr: r.err }
}

export function initLocalRepo(cwd: string, opts: { confirm: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  const s = getAgentLabStatus(cwd)
  if (s.isGitRepo) return { ok: false, message: "já é um repositório git" }
  const r = git(cwd, ["init"])
  if (r.code !== 0) return { ok: false, message: "falha ao inicializar repositório git", stdout: r.out, stderr: r.err }
  return { ok: true, message: "repositório git inicializado", stdout: r.out, stderr: r.err }
}

function validateRemoteName(name: string) {
  return /^[A-Za-z0-9._-]+$/.test(name) && name.length <= 64
}

function validateRemoteUrl(url: string) {
  if (!url || url.length > 2048) return false
  if (/[\s]/.test(url)) return false
  return /^(https:\/\/|git@github\.com:|ssh:\/\/|file:\/\/)/.test(url)
}

export function addRemote(cwd: string, name: string, url: string, opts: { confirm: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateRemoteName(name)) return { ok: false, message: "nome de remote inválido" }
  if (!validateRemoteUrl(url)) return { ok: false, message: "url de remote inválida (use https://, git@github.com:, ssh:// ou file://)" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.remotes.some((r) => r.startsWith(name + "\t") || r.startsWith(name + " "))) return { ok: false, message: `remote já existe: ${name}` }
  const r = git(cwd, ["remote", "add", name, url])
  if (r.code !== 0) return { ok: false, message: "falha ao adicionar remote", stdout: r.out, stderr: r.err }
  return { ok: true, message: `remote adicionado: ${name}`, stdout: r.out, stderr: r.err }
}

export function setRemoteUrl(cwd: string, name: string, url: string, opts: { confirm: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateRemoteName(name)) return { ok: false, message: "nome de remote inválido" }
  if (!validateRemoteUrl(url)) return { ok: false, message: "url de remote inválida (use https://, git@github.com:, ssh:// ou file://)" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  const r = git(cwd, ["remote", "set-url", name, url])
  if (r.code !== 0) return { ok: false, message: "falha ao atualizar remote", stdout: r.out, stderr: r.err }
  return { ok: true, message: `remote atualizado: ${name}`, stdout: r.out, stderr: r.err }
}

export function fetchRemote(cwd: string, remote = "origin", opts: { confirm: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateRemoteName(remote)) return { ok: false, message: "nome de remote inválido" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.conflicts.length > 0) return { ok: false, message: "conflitos presentes; resolva antes de operar" }
  const r = git(cwd, ["fetch", "--prune", remote])
  if (r.code !== 0) return { ok: false, message: "falha no fetch", stdout: r.out, stderr: r.err }
  return { ok: true, message: `fetch ok: ${remote}`, stdout: r.out, stderr: r.err }
}

export function pullRemote(cwd: string, remote = "origin", opts: { confirm: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateRemoteName(remote)) return { ok: false, message: "nome de remote inválido" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.conflicts.length > 0) return { ok: false, message: "conflitos presentes; resolva antes de operar" }
  if (s.dirtyCount > 0) return { ok: false, message: "working tree dirty; commit/stash antes de pull" }
  const r = git(cwd, ["pull", "--ff-only", remote])
  if (r.code !== 0) return { ok: false, message: "falha no pull (ff-only)", stdout: r.out, stderr: r.err }
  return { ok: true, message: `pull ok: ${remote}`, stdout: r.out, stderr: r.err }
}

export function pushRemote(cwd: string, remote = "origin", opts: { confirm: boolean; branch?: string; setUpstream?: boolean }): AgentLabWriteResult {
  if (!opts.confirm) return { ok: false, message: "confirmação obrigatória: passe --confirm" }
  if (!validateRemoteName(remote)) return { ok: false, message: "nome de remote inválido" }
  const s = getAgentLabStatus(cwd)
  if (!s.isGitRepo) return { ok: false, message: "não é repositório git" }
  if (s.conflicts.length > 0) return { ok: false, message: "conflitos presentes; resolva antes de operar" }
  const branch = opts.branch ?? s.branch
  if (!branch) return { ok: false, message: "branch atual desconhecida" }
  if (!validateBranchName(branch)) return { ok: false, message: "nome de branch inválido" }
  const args = ["push"]
  if (opts.setUpstream) args.push("-u")
  args.push(remote, branch)
  const r = git(cwd, args)
  if (r.code !== 0) return { ok: false, message: "falha no push", stdout: r.out, stderr: r.err }
  return { ok: true, message: `push ok: ${remote}/${branch}`, stdout: r.out, stderr: r.err }
}
