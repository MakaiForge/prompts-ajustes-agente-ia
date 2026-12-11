import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { applyUpdate, loadManifest, readUpdateConfig, readUpdateState } from "../../../services/update-service"
import { checkUpdateFromManifest } from "../../../services/release-manifest"
import { OPENCODE_VERSION } from "../../../version"

function detectOs(): "linux" | "windows" | "macos" { if (process.platform === "win32") return "windows"; if (process.platform === "darwin") return "macos"; return "linux" }
function detectArch(): "x64" | "arm64" { return process.arch === "arm64" ? "arm64" : "x64" }

export default Runtime.handler(
  Commands.commands["update-center"].commands.sync,
  Effect.fn("cli.update-center.sync")(function* (input) {
    const cfg = readUpdateConfig().config
    const source = Option.getOrUndefined(input.url) ?? cfg.manifestUrl
    const target = Option.getOrUndefined(input.target) ?? cfg.target
    if (!source) {
      process.stdout.write(JSON.stringify({ ok: false, message: "missing manifest source (use --url or config manifestUrl or MAKAI_UPDATE_MANIFEST_URL)" }, null, 2) + EOL)
      process.exitCode = 1
      return
    }
    const loaded = yield* Effect.promise(() => loadManifest(source))
    const check = checkUpdateFromManifest({ manifest: loaded.manifest, currentVersion: readUpdateState()?.version ?? OPENCODE_VERSION, os: detectOs(), arch: detectArch() })
    const canApply = check.updateAvailable || (check.comparison === null && !!check.compatible)
    if (!canApply) {
      process.stdout.write(JSON.stringify({ ok: true, action: "none", reason: "no update available for target", source: loaded.source, check }, null, 2) + EOL)
      return
    }
    if (!input.confirm) {
      process.stdout.write(JSON.stringify({ ok: false, action: "check-only", message: "update available (or version not comparable); rerun with --confirm --target <dir> to apply", source: loaded.source, target: target ?? null, check }, null, 2) + EOL)
      process.exitCode = 1
      return
    }
    if (!target) {
      process.stdout.write(JSON.stringify({ ok: false, message: "missing target (use --target or config target or MAKAI_UPDATE_TARGET)" }, null, 2) + EOL)
      process.exitCode = 1
      return
    }
    const result = yield* Effect.promise(() => applyUpdate({ manifest: loaded.manifest, source: loaded.source, os: detectOs(), arch: detectArch(), target, confirm: true }))
    process.stdout.write(JSON.stringify({ source: loaded.source, check, ...result }, null, 2) + EOL)
    if (!result.ok) process.exitCode = 1
  }),
)
