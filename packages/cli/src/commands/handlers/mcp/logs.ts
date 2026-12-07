import { EOL } from "node:os"
import { existsSync, readFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

export default Runtime.handler(
  Commands.commands.mcp.commands.logs,
  Effect.fn("cli.mcp.logs")(function* (input) {
    const name = input.name
    const dh = dataHome()
    const candidates: Record<string, string[]> = {
      opencode2api: [
        path.join(dh, "opencode2api", "opencode2api.out.log"),
        path.join(dh, "opencode2api", "opencode2api.err.log"),
      ],
    }
    const files = candidates[name] ?? [path.join(dh, "logs", `${name}.log`)]
    let found = false
    for (const f of files) {
      if (!existsSync(f)) continue
      found = true
      process.stdout.write(`==> ${f} <==${EOL}`)
      try {
        const txt = readFileSync(f, "utf8")
        const lines = txt.split(/\r?\n/)
        process.stdout.write(lines.slice(-200).join(EOL) + EOL)
      } catch (e) {
        process.stdout.write(`error reading ${f}: ${String(e)}${EOL}`)
      }
    }
    if (!found) process.stdout.write(`no logs found for ${name}${EOL}`)
  }),
)
