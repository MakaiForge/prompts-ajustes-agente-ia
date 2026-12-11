import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { readUpdateConfig, writeUpdateConfig } from "../../../services/update-service"

export default Runtime.handler(
  Commands.commands["update-center"].commands.config,
  Effect.fn("cli.update-center.config")(function* (input) {
    const manifestUrl = Option.getOrUndefined(input.manifestUrl)
    const target = Option.getOrUndefined(input.target)
    const channel = Option.getOrUndefined(input.channel)
    const autoSync = Option.getOrUndefined(input.autoSync)
    const hasWrite = manifestUrl !== undefined || target !== undefined || channel !== undefined || autoSync !== undefined
    const out = hasWrite
      ? { configFile: readUpdateConfig().configFile, config: writeUpdateConfig({ manifestUrl, target, channel, autoSync }) }
      : readUpdateConfig()
    process.stdout.write(JSON.stringify(out, null, 2) + EOL)
  }),
)
