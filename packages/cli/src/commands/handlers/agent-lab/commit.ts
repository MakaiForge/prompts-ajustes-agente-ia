import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { commitLocal } from "../../../services/agent-lab"

export default Runtime.handler(
  Commands.commands["agent-lab"].commands.commit,
  Effect.fn("cli.agent-lab.commit")(function* (input) {
    const cwd = Option.getOrElse(input.cwd, () => process.cwd())
    const result = commitLocal(cwd, input.message, { confirm: input.confirm, all: input.all })
    if ((input as any).json) {
      process.stdout.write(JSON.stringify(result, null, 2) + EOL)
    } else {
      process.stdout.write(`${result.ok ? "ok" : "error"} ${result.message}${EOL}`)
      if (result.stdout) process.stdout.write(result.stdout + EOL)
      if (result.stderr) process.stdout.write(result.stderr + EOL)
    }
    if (!result.ok) process.exitCode = 1
  }),
)
