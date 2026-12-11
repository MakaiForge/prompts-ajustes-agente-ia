import { EOL } from "node:os"
import { existsSync } from "node:fs"
import path from "node:path"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function git(cwd: string, args: string[]) {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", env: process.env })
  return {
    code: r.exitCode,
    out: new TextDecoder().decode(r.stdout).trim(),
    err: new TextDecoder().decode(r.stderr).trim(),
  }
}

export default Runtime.handler(
  Commands.commands["agent-lab"].commands.status,
  Effect.fn("cli.agent-lab.status")(function* (input) {
    const cwd = Option.getOrElse(input.cwd, () => process.cwd())
    const lines: string[] = []
    lines.push(`cwd ${cwd}`)
    const inside = git(cwd, ["rev-parse", "--is-inside-work-tree"])
    if (inside.code !== 0 || inside.out !== "true") {
      lines.push("git_repo no")
      lines.push("note Agent Lab Git read-only status: diretório não é repositório git")
      process.stdout.write(lines.join(EOL) + EOL)
      return
    }
    lines.push("git_repo yes")
    const branch = git(cwd, ["branch", "--show-current"])
    const head = git(cwd, ["rev-parse", "--short", "HEAD"])
    const origin = git(cwd, ["remote", "get-url", "origin"])
    const remotes = git(cwd, ["remote", "-v"])
    const status = git(cwd, ["status", "--short"])
    const dirty = status.out ? status.out.split(/\n/).filter(Boolean).length : 0
    lines.push(`branch ${branch.out || "(detached/unknown)"}`)
    lines.push(`head ${head.out || "unknown"}`)
    lines.push(`origin ${origin.code === 0 ? origin.out : "missing"}`)
    lines.push(`dirty ${dirty}`)
    if (remotes.out) {
      for (const line of remotes.out.split(/\n/).filter(Boolean).slice(0, 10)) lines.push(`remote ${line}`)
    } else {
      lines.push("remote none")
    }
    const configHome = process.env.MAKAICODE_CONFIG_DIR ?? process.env.OPENCODE_CONFIG_DIR ?? path.join(process.env.XDG_CONFIG_HOME ?? path.join(process.env.HOME ?? "", ".config"), "makai")
    const knowledge = path.join(configHome, "knowledge")
    lines.push(`knowledge_dir ${existsSync(knowledge) ? "ok" : "missing"} ${knowledge}`)
    lines.push(`knowledge_index ${existsSync(path.join(knowledge, "INDEX.md")) ? "ok" : "missing"}`)
    lines.push(`knowledge_selector ${existsSync(path.join(knowledge, "selector.md")) ? "ok" : "missing"}`)
    lines.push(`agents_md ${existsSync(path.join(configHome, "AGENTS.md")) ? "ok" : "missing"}`)
    if (dirty > 0) {
      lines.push("changes:")
      for (const line of status.out.split(/\n/).filter(Boolean).slice(0, 20)) lines.push(` ${line}`)
    }
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
