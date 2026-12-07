import { EOL } from "node:os"
import { readFileSync } from "node:fs"
import readline from "node:readline/promises"
import path from "node:path"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { serviceDir, setOpenCode2ApiWebuiPassword } from "../../../opencode2api"

function readJson(file: string) {
  try {
    return JSON.parse(readFileSync(file, "utf8"))
  } catch {}
}

async function ask(question: string) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    return await rl.question(question)
  } finally {
    rl.close()
  }
}

// readline has no masked input: read raw keystrokes and echo one star per character.
async function askHidden(question: string) {
  process.stdout.write(question)
  const stdin = process.stdin
  const wasRaw = stdin.isRaw
  stdin.setRawMode?.(true)
  stdin.resume()
  return new Promise<string>((resolve, reject) => {
    let value = ""
    const finish = (callback: () => void) => {
      stdin.off("data", onData)
      stdin.setRawMode?.(wasRaw ?? false)
      stdin.pause()
      callback()
    }
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString("utf8")) {
        if (char === "\r" || char === "\n") {
          process.stdout.write(EOL)
          return finish(() => resolve(value))
        }
        if (char === "\u0003") {
          process.stdout.write(EOL)
          return finish(() => reject(new Error("cancelado")))
        }
        if (char === "\u007f" || char === "\b") {
          if (!value) continue
          value = value.slice(0, -1)
          process.stdout.write("\b \\b")
          continue
        }
        if (char < " ") continue
        value += char
        process.stdout.write("*")
      }
    }
    stdin.on("data", onData)
  })
}

export default Runtime.handler(
  Commands.commands.opencode2api.commands.password,
  Effect.fn("cli.opencode2api.password")(function* (input) {
    const next = Option.getOrUndefined(input.set)
    if (next) {
      const result = yield* Effect.tryPromise(() => setOpenCode2ApiWebuiPassword(next))
      process.stdout.write(
        `senha do WebUI atualizada · usuário ${result.username} · ${result.webui ?? "127.0.0.1:8081"}${EOL}`,
      )
      return
    }

    const dir = serviceDir()
    const cfg = readJson(path.join(dir, "config.json"))
    const info = readJson(path.join(dir, "connection.json"))
    const hash = cfg?.webui?.password_hash
    const password =
      info?.webui_password && (!info?.webui_password_hash || info.webui_password_hash === hash)
        ? info.webui_password
        : undefined
    const listen = cfg?.webui?.listen ?? "127.0.0.1:8081"
    const lines = [
      `WebUI http://${listen}`,
      `usuário ${cfg?.webui?.username ?? info?.webui_user ?? "admin"}`,
      password
        ? `senha ${password}`
        : "senha não disponível (alterada no WebUI); defina outra com: makai opencode2api password --set <nova>",
    ]
    process.stdout.write(lines.join(EOL) + EOL)

    if (!process.stdin.isTTY || !process.stdout.isTTY) return
    const answer = yield* Effect.tryPromise(() => ask("Definir uma nova senha agora? [s/N] "))
    if (!/^s/i.test(answer.trim())) return
    const first = yield* Effect.tryPromise(() => askHidden("Nova senha (mín. 10): "))
    if (first.length < 10) {
      process.stdout.write("senha curta (mínimo 10); nada foi alterado" + EOL)
      return
    }
    const second = yield* Effect.tryPromise(() => askHidden("Confirmar senha: "))
    if (first !== second) {
      process.stdout.write("as senhas não coincidem; nada foi alterado" + EOL)
      return
    }
    const result = yield* Effect.tryPromise(() => setOpenCode2ApiWebuiPassword(first))
    process.stdout.write(`senha atualizada · usuário ${result.username} · ${result.webui ?? "127.0.0.1:8081"}` + EOL)
  }),
)
