import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { rollbackUpdate } from "../../../services/update-service"

export default Runtime.handler(
  Commands.commands["update-center"].commands.rollback,
  Effect.fn("cli.update-center.rollback")(function* (input) {
    const result = rollbackUpdate(input.confirm)
    if (input.json) {
      process.stdout.write(JSON.stringify(result, null, 2) + EOL)
    } else {
      process.stdout.write(`${result.ok ? "ok" : "error"} ${result.message}${EOL}`)
      if (result.ok) process.stdout.write(`target=${result.state.target}${EOL}`)
    }
    if (!result.ok) process.exitCode = 1
  }),
)
