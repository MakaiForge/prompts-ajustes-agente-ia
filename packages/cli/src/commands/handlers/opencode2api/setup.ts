import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { setupOpenCode2ApiInteractive } from "../../../opencode2api"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.setup,
  Effect.fn("cli.opencode2api.setup")(function* (input) {
    yield* Effect.tryPromise(() => setupOpenCode2ApiInteractive({ force: input.force === true }))
  }),
)
