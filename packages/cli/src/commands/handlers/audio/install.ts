import { EOL } from "node:os"
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function dataHome() {
  if (process.env.MAKAICODE_DATA_DIR) return process.env.MAKAICODE_DATA_DIR
  return path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}

export default Runtime.handler(
  Commands.commands.audio.commands.install,
  Effect.fn("cli.audio.install")(function* (input) {
    const dh = dataHome()
    const candidates = [
      path.join(dh, "scripts", "install-audio-tools.sh"),
      path.resolve("script/install-audio-tools.sh"),
    ]
    const script = candidates.find((item) => existsSync(item))
    if (!script) {
      process.stderr.write("install-audio-tools.sh não encontrado; rode 'makai bootstrap run' antes." + EOL)
      process.exitCode = 1
      return
    }
    const bash = spawnSync(process.platform === "win32" ? "bash.exe" : "bash", ["--version"], { stdio: "ignore" })
    if (bash.status !== 0) {
      process.stderr.write("bash não encontrado; instale o Git Bash (Windows) para rodar o instalador de áudio." + EOL)
      process.exitCode = 1
      return
    }
    const mic = Option.getOrUndefined(input.mic)
    const args = [script, ...(mic ? ["--mic", mic] : [])]
    const result = spawnSync(process.platform === "win32" ? "bash.exe" : "bash", args, { stdio: "inherit" })
    process.exitCode = result.status ?? 1
  }),
)
