import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../runtime"
import { fmt } from "../../format"

export default Runtime.handler(
  Commands.commands.opencode2api.commands["idle-time"],
  Effect.fn("cli.opencode2api.idle-time")(function* (input) {
    const m = yield* Effect.promise(() => import("../../../opencode2api"))
    const presence = yield* Effect.promise(() => import("../../../opencode2api-presence"))
    const value = Option.getOrUndefined(input.value)
    if (!value || value === "status") {
      const idleMs = m.getOpenCode2ApiIdleTime()
      const snap = presence.openCode2ApiPresenceSnapshot()
      yield* fmt.print({
        ok: true,
        idleMs,
        idle: presence.formatIdleTime(idleMs),
        defaultMs: presence.OPENCODE2API_IDLE_MS,
        active: snap.active,
        tracked: snap.tracked,
        sweeperRunning: snap.sweeperRunning,
      })
      return
    }

    const ms = presence.parseIdleTime(value)
    if (ms === undefined) {
      yield* fmt.print({
        ok: false,
        message: "valor inválido. Use: status | off | 1m | 2m | 3m | 4m | 10m | 15m | 60m (ou ms/s/m/h)",
      })
      return
    }
    m.saveOpenCode2ApiIdleTime(ms)
    yield* fmt.print({ ok: true, idleMs: ms, idle: presence.formatIdleTime(ms) })
  }),
)
