import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.status,
  Effect.fn("cli.bootstrap.status")(function* () {
    const { readBootstrapState, readBootstrapProgress, getDataHome, getConfigHome } = yield* Effect.promise(() => import("../../../bootstrap"))
    const state = readBootstrapState()
    const progress = readBootstrapProgress()
    const lines: string[] = []
    lines.push(`data_home ${getDataHome()}`)
    lines.push(`config_home ${getConfigHome()}`)
    if (!state) {
      lines.push("bootstrap_state missing")
    } else {
      lines.push(`bootstrap_version ${state.version}`)
      lines.push(`installed_at ${state.installedAt}`)
      lines.push(`updated_at ${state.updatedAt}`)
      for (const [id, c] of Object.entries(state.components)) {
        lines.push(`${c.ok ? "ok" : c.skipped ? "skip" : "fail"} ${id}${c.detail ? ` ${c.detail}` : ""}`)
      }
    }
    if (progress) lines.push(`last_progress ${progress.percent ?? "?"}% ${progress.phase ?? ""} ${progress.type} ${progress.component ?? ""} ${progress.status ?? ""} ${progress.message ?? ""}`.trim())
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
