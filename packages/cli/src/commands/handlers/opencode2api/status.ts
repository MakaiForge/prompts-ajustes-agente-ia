import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { openCode2ApiStatus } from "../../../opencode2api"
import { report } from "./shared"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.status,
  Effect.fn("cli.opencode2api.status")(function* () {
    report(yield* Effect.tryPromise(() => openCode2ApiStatus()))
  }),
)
