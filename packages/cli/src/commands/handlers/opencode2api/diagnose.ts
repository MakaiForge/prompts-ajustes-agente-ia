import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { diagnoseOpenCode2Api } from "../../../opencode2api"
import { actionable2ApiHint, windowsDesktopNotify } from "../../../windows-notify"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.diagnose,
  Effect.fn("cli.opencode2api.diagnose")(function* () {
    const d = yield* Effect.tryPromise(() => diagnoseOpenCode2Api())
    process.stdout.write(JSON.stringify(d, null, 2) + "\n")
    const hint = actionable2ApiHint(d)
    if (hint) {
      process.stderr.write(hint + "\n")
      windowsDesktopNotify("Makai: 2API com problema", hint)
    }
  }),
)
