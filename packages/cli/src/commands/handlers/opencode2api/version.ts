import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../runtime"
import { fmt } from "../../format"

export default Runtime.handler(
  Commands.commands.opencode2api.commands.version,
  Effect.fn("cli.opencode2api.version")(function* () {
    const m = yield* Effect.promise(() => import("../../../opencode2api"))
    const bin = m.findOpenCode2ApiBin()
    const version = bin
      ? yield* Effect.promise(async () => {
          const { spawnSync } = await import("node:child_process")
          for (const args of [["--version"], ["-version"], ["version"]]) {
            const out = spawnSync(bin, args, { encoding: "utf8", timeout: 3000 })
            const text = ((out.stdout || "") + "\n" + (out.stderr || "")).trim()
            if (out.status === 0 && text) return text.split(/\r?\n/)[0]
          }
          return null
        })
      : null
    yield* fmt.print({
      ok: true,
      version,
      bin: bin ?? null,
      serviceDir: m.serviceDir(),
      api: "http://127.0.0.1:9090/v1",
      webui: "http://127.0.0.1:9091",
    })
  }),
)
