import { EOL } from "node:os"
import os from "node:os"
import path from "node:path"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { applyPromptPack, loadManifest, readUpdateConfig } from "../../../services/update-service"

function detectOs(): "linux" | "windows" | "macos" { if (process.platform === "win32") return "windows"; if (process.platform === "darwin") return "macos"; return "linux" }
function detectArch(): "x64" | "arm64" { return process.arch === "arm64" ? "arm64" : "x64" }

export default Runtime.handler(
  Commands.commands["update-center"].commands["apply-pack"],
  Effect.fn("cli.update-center.apply-pack")(function* (input) {
    const cfg = readUpdateConfig().config
    const source = Option.getOrUndefined(input.url) ?? cfg.manifestUrl
    if (!source) { process.stdout.write(JSON.stringify({ ok:false, message:"missing manifest source" }) + EOL); process.exitCode = 1; return }
    const loaded = yield* Effect.promise(() => loadManifest(source))
    const result = yield* Effect.promise(() => applyPromptPack({
      manifest: loaded.manifest,
      source: loaded.source,
      os: Option.getOrElse(input.os, detectOs),
      arch: Option.getOrElse(input.arch, detectArch),
      artifactId: Option.getOrUndefined(input.artifact),
      configTarget: Option.getOrUndefined(input.target) ?? path.join(os.homedir(), ".config", "makai"),
      confirm: input.confirm === true,
    }))
    process.stdout.write(JSON.stringify({ source: loaded.source, ...result }, null, 2) + EOL)
    if (!result.ok) process.exitCode = 1
  }),
)
