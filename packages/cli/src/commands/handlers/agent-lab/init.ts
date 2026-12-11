import { EOL } from "node:os"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { initLocalRepo } from "../../../services/agent-lab"

export default Runtime.handler(
  Commands.commands["agent-lab"].commands.init,
  Effect.fn("cli.agent-lab.init")(function* (input) {
    const cwd = Option.getOrElse(input.cwd, () => process.cwd())
    const result = initLocalRepo(cwd, { confirm: input.confirm })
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
