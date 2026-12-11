import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../runtime"
import { fmt } from "../../format"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.logs,
  Effect.fn("cli.opencode2api.logs")(function* (input) {
    const m = yield* Effect.promise(() => import("../../../opencode2api"))
    const fs = yield* Effect.promise(() => import("node:fs/promises"))
    const path = yield* Effect.promise(() => import("node:path"))
    const n = Math.max(1, Number(Option.getOrUndefined(input.lines) ?? "120") || 120)
    const file = path.join(m.serviceDir(), "opencode2api.out.log")
    const raw = yield* Effect.promise(() => fs.readFile(file, "utf8").catch(() => ""))
    const lines = raw.split("\n").filter(Boolean).slice(-n)
    if (input.json) {
      yield* fmt.print({ ok: true, file, lines })
      return
    }
    if (!lines.length) {
      yield* fmt.out(`(sem logs em ${file})`)
      return
    }
    for (const line of lines) yield* fmt.out(line)
  }),
)
