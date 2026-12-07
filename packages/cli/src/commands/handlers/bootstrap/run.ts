import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.run,
  Effect.fn("cli.bootstrap.run")(function* (input) {
    const { bootstrapMakai } = yield* Effect.promise(() => import("../../../bootstrap"))
    const result = yield* Effect.promise(() => bootstrapMakai({ force: input.force }))
    if (!result) {
      process.stdout.write("bootstrap skipped" + EOL)
      return
    }
    const lines: string[] = []
    lines.push(`ok ${result.ok}`)
    for (const [id, c] of Object.entries(result.state.components)) {
      lines.push(`${c.ok ? "ok" : c.skipped ? "skip" : "fail"} ${id}${c.detail ? ` ${c.detail}` : ""}`)
    }
    for (const e of result.errors) lines.push(`error ${e.id}: ${e.error}`)
    process.stdout.write(lines.join(EOL) + EOL)
    if (!result.ok) process.exitCode = 1
  }),
)
