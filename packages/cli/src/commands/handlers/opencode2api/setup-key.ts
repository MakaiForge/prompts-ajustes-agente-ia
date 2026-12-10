import { Effect, Option } from "effect"
import { createInterface } from "node:readline/promises"
import { stdin as input, stdout as output } from "node:process"
import { spawn } from "node:child_process"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { applyOpenCode2ApiUpstreamKey, diagnoseOpenCode2Api } from "../../../opencode2api"

async function openExternalUrl(url: string) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open"
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url]
  await new Promise<void>((resolve) => {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true })
    child.on("error", () => resolve())
    child.unref()
    resolve()
  })
}

async function promptHidden(question: string) {
  if (!input.isTTY) {
    const rl = createInterface({ input, output })
    try {
      return (await rl.question(question)).trim()
    } finally {
      rl.close()
    }
  }
  output.write(question)
  const muted = input as NodeJS.ReadStream & { isRaw?: boolean }
  const wasRaw = !!muted.isRaw
  if (muted.setRawMode) muted.setRawMode(true)
  return await new Promise<string>((resolve) => {
    let buf = ""
    const onData = (chunk: Buffer | string) => {
      const s = typeof chunk === "string" ? chunk : chunk.toString("utf8")
      for (const ch of s) {
        if (ch === "\n" || ch === "\r" || ch === "\u0004") {
          if (muted.setRawMode) muted.setRawMode(wasRaw)
          input.off("data", onData)
          output.write("\n")
          resolve(buf.trim())
          return
        }
        if (ch === "\u0003") {
          if (muted.setRawMode) muted.setRawMode(wasRaw)
          input.off("data", onData)
          output.write("\n")
          resolve("")
          return
        }
        if (ch === "\u007f" || ch === "\b") {
          buf = buf.slice(0, -1)
          continue
        }
        buf += ch
      }
    }
    input.on("data", onData)
  })
}

export default Runtime.handler(
  Commands.commands.opencode2api.commands["setup-key"],
  Effect.fn("cli.opencode2api.setup-key")(function* (args) {
    const provider = (args.provider ?? "zen") as "zen" | "go"
    if (provider !== "zen" && provider !== "go") throw new Error("--provider must be zen or go")
    const open = args.open !== false
    if (open) {
      const url = provider === "go" ? "https://opencode.ai/zen/go" : "https://opencode.ai/zen"
      yield* Effect.tryPromise(() => openExternalUrl(url)).pipe(Effect.ignore)
      process.stderr.write(`Abra e copie sua chave: ${url}\n`)
    }
    const fromFlag = Option.getOrUndefined(args.key)?.trim() ?? ""
    const key = (fromFlag || (yield* Effect.tryPromise(() => promptHidden(`Cole a chave ${provider.toUpperCase()} (entrada oculta): `)))).trim()
    if (!key) throw new Error("Nenhuma chave informada")
    const r = yield* Effect.tryPromise(() => applyOpenCode2ApiUpstreamKey({ provider, key, restart: args.restart === true }))
    const d = yield* Effect.tryPromise(() => diagnoseOpenCode2Api())
    process.stdout.write(JSON.stringify({ ...r, diagnosis: d, keyConfigured: true }, null, 2) + "\n")
    process.stderr.write(`Chave ${provider.toUpperCase()} salva em config local. ${r.restarted ? "2API reiniciado." : "Reinicie o 2API se necessário para aplicar."}\n`)
  }),
)
