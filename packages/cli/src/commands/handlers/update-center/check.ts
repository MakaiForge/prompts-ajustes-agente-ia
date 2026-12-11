import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { checkUpdateFromManifest, fetchReleaseManifest, validateReleaseManifestFile } from "../../../services/release-manifest"
import { readUpdateConfig } from "../../../services/update-service"
import { OPENCODE_VERSION } from "../../../version"

function detectOs(): "linux" | "windows" | "macos" {
  if (process.platform === "win32") return "windows"
  if (process.platform === "darwin") return "macos"
  return "linux"
}
function detectArch(): "x64" | "arm64" {
  return process.arch === "arm64" ? "arm64" : "x64"
}

function fileFromUrl(url: string) {
  if (url.startsWith("file://")) return decodeURIComponent(url.slice("file://".length))
  return undefined
}

export default Runtime.handler(
  Commands.commands["update-center"].commands.check,
  Effect.fn("cli.update-center.check")(function* (input) {
    const file = Option.getOrUndefined(input.file)
    const url = Option.getOrUndefined(input.url) ?? process.env.MAKAI_UPDATE_MANIFEST_URL ?? readUpdateConfig().config.manifestUrl
    let v
    let source = ""
    if (file) {
      source = file
      v = validateReleaseManifestFile(file)
    } else if (url) {
      source = url
      const local = fileFromUrl(url)
      if (local) {
        v = validateReleaseManifestFile(local)
      } else if (/^https?:\/\//.test(url)) {
        v = yield* Effect.promise(() => fetchReleaseManifest(url, 10000))
      } else {
        process.stdout.write(`invalid manifest source: ${url}${EOL}`)
        process.stdout.write(`use a local file path, file:// URL, or https:// URL${EOL}`)
        process.exitCode = 1
        return
      }
    } else {
      process.stdout.write(`missing manifest source${EOL}`)
      process.stdout.write(`provide a file argument, --url, or set MAKAI_UPDATE_MANIFEST_URL${EOL}`)
      process.exitCode = 1
      return
    }

    if (!v.ok || !v.manifest) {
      process.stdout.write(`invalid ${source}${EOL}`)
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
    process.stdout.write(JSON.stringify({ source, ...result }, null, 2) + EOL)
  }),
)
