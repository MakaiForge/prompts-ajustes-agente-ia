import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { ensureOpenCode2ApiBackground, openCode2ApiStatus } from "../../../opencode2api"
import { report } from "./shared"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.start,
  Effect.fn("cli.opencode2api.start")(function* () {
    yield* Effect.tryPromise(() => ensureOpenCode2ApiBackground())
    report(yield* Effect.tryPromise(() => openCode2ApiStatus()))
  }),
)
