import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { getAgentLabDiffStat, getAgentLabLog, getAgentLabStatus } from "../../../services/agent-lab"

export default Runtime.handler(
  Commands.commands["agent-lab"].commands.status,
  Effect.fn("cli.agent-lab.status")(function* (input) {
    const cwd = Option.getOrElse(input.cwd, () => process.cwd())
    const s = getAgentLabStatus(cwd)
    const log = input.log && s.isGitRepo ? getAgentLabLog(cwd, 10) : undefined
    const diffStat = input.diff && s.isGitRepo ? getAgentLabDiffStat(cwd) : undefined
    if (input.json) {
      process.stdout.write(JSON.stringify({ ...s, log, diffStat }, null, 2) + EOL)
      return
    }
    const lines: string[] = []
    lines.push(`cwd ${s.cwd}`)
    lines.push(`git_repo ${s.isGitRepo ? "yes" : "no"}`)
    if (!s.isGitRepo) {
      lines.push("note Agent Lab Git read-only status: diretório não é repositório git")
    } else {
      lines.push(`branch ${s.branch ?? "(detached/unknown)"}`)
      lines.push(`head ${s.head ?? "unknown"}`)
      lines.push(`origin ${s.origin ?? "missing"}`)
      lines.push(`upstream ${s.upstream ?? "missing"}`)
      if (s.ahead !== undefined || s.behind !== undefined) lines.push(`ahead_behind ${s.ahead ?? 0} ${s.behind ?? 0}`)
      lines.push(`dirty ${s.dirtyCount}`)
      lines.push(`conflicts ${s.conflicts.length}`)
      if (s.remotes.length) for (const line of s.remotes.slice(0, 10)) lines.push(`remote ${line}`)
      else lines.push("remote none")
      if (s.conflicts.length) for (const line of s.conflicts.slice(0, 20)) lines.push(`conflict ${line}`)
    }
    lines.push(`knowledge_dir ${s.knowledge.exists ? "ok" : "missing"} ${s.knowledge.dir}`)
    lines.push(`knowledge_index ${s.knowledge.index ? "ok" : "missing"}`)
    lines.push(`knowledge_selector ${s.knowledge.selector ? "ok" : "missing"}`)
    lines.push(`agents_md ${s.knowledge.agentsMd ? "ok" : "missing"}`)
    lines.push(`safe_local_write ${s.guards.safeForLocalWrite ? "yes" : "no"}`)
    lines.push(`safe_push ${s.guards.safeForPush ? "yes" : "no"}`)
    for (const issue of s.guards.issues) lines.push(`guard ${issue}`)
    if (s.changes.length) {
      lines.push("changes:")
      for (const line of s.changes.slice(0, 20)) lines.push(` ${line}`)
    }
    if (log?.length) {
      lines.push("log:")
      for (const line of log) lines.push(` ${line}`)
    }
    if (diffStat?.length) {
      lines.push("diff_stat:")
      for (const line of diffStat) lines.push(` ${line}`)
    }
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
