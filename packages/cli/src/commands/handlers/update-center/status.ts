import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { readUpdateConfig, readUpdateState, updateCacheDir, updateStateFile } from "../../../services/update-service"

export default Runtime.handler(
  Commands.commands["update-center"].commands.status,
  Effect.fn("cli.update-center.status")(function* (input) {
    const state = readUpdateState()
    const cfg = readUpdateConfig()
    const out = { stateFile: updateStateFile(), cacheDir: updateCacheDir(), configFile: cfg.configFile, config: cfg.config, state: state ?? null }
    if (input.json) {
      process.stdout.write(JSON.stringify(out, null, 2) + EOL)
      return
    }
    if (!state) {
      process.stdout.write(`no update state (${out.stateFile})${EOL}`)
      return
    }
    process.stdout.write(`product=${state.product} channel=${state.channel} version=${state.version} artifact=${state.artifactId}${EOL}`)
    process.stdout.write(`target=${state.target}${EOL}`)
    process.stdout.write(`sha256=${state.sha256}${EOL}`)
    process.stdout.write(`updatedAt=${state.updatedAt}${EOL}`)
    if (state.backup) process.stdout.write(`backup=${state.backup}${EOL}`)
  }),
)
