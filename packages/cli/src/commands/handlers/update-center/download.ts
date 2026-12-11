import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { downloadArtifact, loadManifest } from "../../../services/update-service"

function detectOs(): "linux" | "windows" | "macos" {
  if (process.platform === "win32") return "windows"
  if (process.platform === "darwin") return "macos"
  return "linux"
}
function detectArch(): "x64" | "arm64" { return process.arch === "arm64" ? "arm64" : "x64" }

export default Runtime.handler(
  Commands.commands["update-center"].commands.download,
  Effect.fn("cli.update-center.download")(function* (input) {
    const file = Option.getOrUndefined(input.file)
    const url = Option.getOrUndefined(input.url) ?? process.env.MAKAI_UPDATE_MANIFEST_URL
    const source = file ?? url
    if (!source) {
      process.stdout.write(`missing manifest source${EOL}`)
      process.exitCode = 1
      return
    }
    const loaded = yield* Effect.promise(() => loadManifest(source))
    const result = yield* Effect.promise(() => downloadArtifact({
      manifest: loaded.manifest,
      os: Option.getOrElse(input.os, detectOs),
      arch: Option.getOrElse(input.arch, detectArch),
      artifactId: Option.getOrUndefined(input.artifact),
    }))
    const out = { ok: true, source: loaded.source, ...result }
    if (input.json) {
      process.stdout.write(JSON.stringify(out, null, 2) + EOL)
      return
    }
    process.stdout.write(`ok downloaded artifact=${result.artifact.id} sha256=${result.sha256} size=${result.size}${EOL}`)
    process.stdout.write(`file=${result.file}${EOL}`)
  }),
)
