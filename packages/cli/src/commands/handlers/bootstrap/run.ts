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

    // After bootstrap, offer interactive 2API setup (key + password + Makai config) when needed.
    const tty = !!process.stdin.isTTY && !!process.stdout.isTTY
    if (tty) {
      const api = yield* Effect.promise(() => import("../../../opencode2api"))
      const state = api.openCode2ApiSetupState()
      const needs = input.force || !state.hasUpstream || state.hasDefaultPassword
      if (needs) {
        yield* Effect.tryPromise(() => api.setupOpenCode2ApiInteractive({ force: input.force }))
      }
    }
  }),
)
