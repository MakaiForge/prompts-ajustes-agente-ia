import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { ensureOpenCode2ApiHealthy } from "../../../opencode2api"
import { actionable2ApiHint, windowsDesktopNotify } from "../../../windows-notify"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.recover,
  Effect.fn("cli.opencode2api.recover")(function* () {
    const r = yield* Effect.tryPromise(() => ensureOpenCode2ApiHealthy({ restartOnFail: true }))
    process.stdout.write(JSON.stringify({ ok: r.ok, restarted: r.restarted, diagnosis: r.diagnosis }, null, 2) + "\n")
    const hint = actionable2ApiHint(r.diagnosis)
    if (hint) {
      process.stderr.write(hint + "\n")
      windowsDesktopNotify("Makai: 2API ainda com problema", hint)
    } else if (r.restarted) {
      process.stderr.write("2API recuperado (reinício automático aplicado).\n")
    }
  }),
)
