import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { stopOpenCode2ApiBackground } from "../../../opencode2api"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.stop,
  Effect.fn("cli.opencode2api.stop")(function* () {
    const stopped = yield* Effect.tryPromise(() => stopOpenCode2ApiBackground())
    process.stdout.write((stopped ? "gateway e supervisor parados" : "nada estava rodando") + EOL)
  }),
)
