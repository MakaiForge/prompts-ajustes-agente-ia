import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { checkUpdateFromManifest, validateReleaseManifestFile } from "../../../services/release-manifest"
import { OPENCODE_VERSION } from "../../../version"

function detectOs(): "linux" | "windows" | "macos" {
  if (process.platform === "win32") return "windows"
  if (process.platform === "darwin") return "macos"
  return "linux"
}
function detectArch(): "x64" | "arm64" {
  return process.arch === "arm64" ? "arm64" : "x64"
}

export default Runtime.handler(
  Commands.commands["update-center"].commands.check,
  Effect.fn("cli.update-center.check")(function* (input) {
    const v = validateReleaseManifestFile(input.file)
    if (!v.ok || !v.manifest) {
      process.stdout.write(`invalid ${input.file}${EOL}`)
      for (const err of v.errors) process.stdout.write(`- ${err}${EOL}`)
      process.exitCode = 1
      return
    }
    const result = checkUpdateFromManifest({
      manifest: v.manifest,
      currentVersion: Option.getOrElse(input.current, () => OPENCODE_VERSION),
      os: Option.getOrElse(input.os, detectOs),
      arch: Option.getOrElse(input.arch, detectArch),
    })
    process.stdout.write(JSON.stringify(result, null, 2) + EOL)
  }),
)
