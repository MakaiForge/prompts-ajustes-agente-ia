import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { applyUpdate, loadManifest } from "../../../services/update-service"

function detectOs(): "linux" | "windows" | "macos" {
  if (process.platform === "win32") return "windows"
  if (process.platform === "darwin") return "macos"
  return "linux"
}
function detectArch(): "x64" | "arm64" { return process.arch === "arm64" ? "arm64" : "x64" }

export default Runtime.handler(
  Commands.commands["update-center"].commands.apply,
  Effect.fn("cli.update-center.apply")(function* (input) {
    const file = Option.getOrUndefined(input.file)
    const url = Option.getOrUndefined(input.url) ?? process.env.MAKAI_UPDATE_MANIFEST_URL
    const source = file ?? url
    const target = Option.getOrUndefined(input.target)
    if (!source) {
      process.stdout.write(`missing manifest source${EOL}`)
      process.exitCode = 1
      return
    }
    if (!target) {
      process.stdout.write(`missing --target${EOL}`)
      process.exitCode = 1
      return
    }
    const loaded = yield* Effect.promise(() => loadManifest(source))
    const result = yield* Effect.promise(() => applyUpdate({
      manifest: loaded.manifest,
      source: loaded.source,
      os: Option.getOrElse(input.os, detectOs),
      arch: Option.getOrElse(input.arch, detectArch),
      artifactId: Option.getOrUndefined(input.artifact),
      target,
      confirm: input.confirm,
    }))
    if (input.json) {
      process.stdout.write(JSON.stringify({ source: loaded.source, ...result }, null, 2) + EOL)
    } else {
      process.stdout.write(`${result.ok ? "ok" : "error"} ${result.message}${EOL}`)
      if (result.ok) {
        process.stdout.write(`version=${result.state.version} artifact=${result.state.artifactId}${EOL}`)
        process.stdout.write(`target=${result.state.target}${EOL}`)
        if (result.state.backup) process.stdout.write(`backup=${result.state.backup}${EOL}`)
      }
    }
    if (!result.ok) process.exitCode = 1
  }),
)
