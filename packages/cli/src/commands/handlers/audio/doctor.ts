import { EOL } from "node:os"
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "makai")
}
function has(cmd: string) {
  const r = spawnSync(process.platform === "win32" ? "where" : "which", [cmd], { stdio: "ignore" })
  return r.status === 0
}

export default Runtime.handler(
  Commands.commands.audio.commands.doctor,
  Effect.fn("cli.audio.doctor")(function* () {
    const lines: string[] = []
    const dh = dataHome()
    const bin = path.join(dh, "bin")
    for (const cmd of ["ffmpeg", "ffplay", "ffprobe", "vlc", "cvlc", "pw-play", "aplay", "paplay", "mpv"]) {
      const managed = path.join(bin, process.platform === "win32" ? `${cmd}.exe` : cmd)
      const managedOk = existsSync(managed)
      const sysOk = has(cmd)
      lines.push(`${cmd} ${managedOk ? "managed" : sysOk ? "system" : "missing"}${managedOk ? ` ${managed}` : ""}`)
    }
    if (process.platform === "win32") {
      const ps = spawnSync("powershell", ["-NoProfile", "-Command", "exit 0"], { stdio: "ignore" })
      lines.push(`powershell_sound ${ps.status === 0 ? "ok" : "missing"}`)
    }
    lines.push(`data_home ${dh}`)
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
