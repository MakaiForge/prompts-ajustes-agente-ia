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
    const lines: string[] = []
    lines.push(`cwd ${s.cwd}`)
    lines.push(`git_repo ${s.isGitRepo ? "yes" : "no"}`)
    if (!s.isGitRepo) {
      lines.push("note Agent Lab Git read-only status: diretório não é repositório git")
    } else {
      lines.push(`branch ${s.branch ?? "(detached/unknown)"}`)
      lines.push(`head ${s.head ?? "unknown"}`)
      lines.push(`origin ${s.origin ?? "missing"}`)
      lines.push(`dirty ${s.dirtyCount}`)
      if (s.remotes.length) for (const line of s.remotes.slice(0, 10)) lines.push(`remote ${line}`)
      else lines.push("remote none")
    }
    lines.push(`knowledge_dir ${s.knowledge.exists ? "ok" : "missing"} ${s.knowledge.dir}`)
    lines.push(`knowledge_index ${s.knowledge.index ? "ok" : "missing"}`)
    lines.push(`knowledge_selector ${s.knowledge.selector ? "ok" : "missing"}`)
    lines.push(`agents_md ${s.knowledge.agentsMd ? "ok" : "missing"}`)
    if (s.changes.length) {
      lines.push("changes:")
      for (const line of s.changes.slice(0, 20)) lines.push(` ${line}`)
    }
    if (input.log && s.isGitRepo) {
      lines.push("log:")
      for (const line of getAgentLabLog(cwd, 10)) lines.push(` ${line}`)
    }
    if (input.diff && s.isGitRepo) {
      lines.push("diff_stat:")
      for (const line of getAgentLabDiffStat(cwd)) lines.push(` ${line}`)
    }
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
