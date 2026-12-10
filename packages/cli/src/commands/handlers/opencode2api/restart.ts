import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { restartOpenCode2ApiBackground } from "../../../opencode2api"
import { report } from "./shared"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.restart,
  Effect.fn("cli.opencode2api.restart")(function* () {
    const r = yield* Effect.tryPromise(() => restartOpenCode2ApiBackground())
    report({ supervisor: r.supervisor ?? null, gateway: r.gateway ?? null, listening: r.listening })
  }),
)
