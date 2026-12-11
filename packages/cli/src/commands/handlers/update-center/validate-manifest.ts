import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { validateReleaseManifestFile } from "../../../services/release-manifest"

export default Runtime.handler(
  Commands.commands["update-center"].commands["validate-manifest"],
  Effect.fn("cli.update-center.validate-manifest")(function* (input) {
    const result = validateReleaseManifestFile(input.file)
    if (input.json) {
      process.stdout.write(JSON.stringify({ file: input.file, ...result }, null, 2) + EOL)
      if (!result.ok) process.exitCode = 1
      return
    }
    if (result.ok) {
      process.stdout.write(`ok ${input.file}${EOL}`)
      process.stdout.write(`product=${result.manifest?.product} channel=${result.manifest?.channel} version=${result.manifest?.version} artifacts=${result.manifest?.artifacts.length ?? 0}${EOL}`)
      return
    }
    process.stdout.write(`invalid ${input.file}${EOL}`)
    for (const err of result.errors) process.stdout.write(`- ${err}${EOL}`)
    process.exitCode = 1
  }),
)
