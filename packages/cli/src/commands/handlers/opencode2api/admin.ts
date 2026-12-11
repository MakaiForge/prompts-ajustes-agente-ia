import { EOL } from "node:os"
import { readFileSync } from "node:fs"
import { Effect, Option } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import {
  AdminError,
  adminAccount,
  adminAuthSession,
  adminAvailability,
  adminConfig,
  adminDebugInference,
  adminDebugModels,
  adminKeys,
  adminKeysCreate,
  adminKeysDelete,
  adminKeysUpdate,
  adminLogin,
  adminLogout,
  adminLogs,
  adminModelsManual,
  adminModelsProbe,
  adminModelsRestore,
  adminMonitor,
  adminOAuthCancel,
  adminOAuthDisconnect,
  adminOAuthPoll,
  adminOAuthStart,
  adminOAuthStatus,
  adminProxyCheck,
  adminPutConfig,
  adminQuotas,
  adminReveal,
  adminReload,
  adminRotation,
  adminRotationSave,
  adminRotationSelect,
  adminSnapshot,
  type AdminOptions,
} from "../../../opencode2api-admin"

type Json = Record<string, unknown>

function text(value: unknown) {
  return value === undefined || value === null ? "—" : String(value)
}

function parseBool(raw: string | undefined, name: string) {
  if (raw === undefined || raw === "") return undefined
  const value = raw.trim().toLowerCase()
  if (["1", "true", "yes", "on"].includes(value)) return true
  if (["0", "false", "no", "off"].includes(value)) return false
  throw new AdminError(`${name} must be true|false`, "invalid_argument")
}

function parseBoolRequired(raw: string | undefined, name: string) {
  const value = parseBool(raw, name)
  if (value === undefined) throw new AdminError(`${name} is required`, "invalid_argument")
  return value
}

function required(raw: string | undefined, name: string) {
  if (raw === undefined || raw === "") throw new AdminError(`${name} is required`, "invalid_argument")
  return raw
}

function readBody(file: string | undefined) {
  if (!file) throw new AdminError("--file is required for this verb", "invalid_argument")
  const raw = readFileSync(file === "-" ? 0 : file, "utf8")
  try {
    return JSON.parse(raw) as Json
  } catch (error) {
    throw new AdminError(`invalid JSON body: ${error instanceof Error ? error.message : String(error)}`, "invalid_json")
  }
}

function plan(raw: string | undefined) {
  const value = required(raw, "--plan").trim().toLowerCase()
  if (value !== "zen" && value !== "go") throw new AdminError("--plan must be zen|go", "invalid_argument")
  return value
}

function opts(input: any): AdminOptions {
  return {
    password: Option.getOrUndefined(input.password),
    username: Option.getOrUndefined(input.username),
  }
}

function human(verb: string, result: any) {
  if (verb === "snapshot") {
    const rows: string[] = []
    rows.push(`admin: ${text(result.base)} (${text(result.username)})`)
    const counts = result.counts ?? {}
    rows.push(
      `chaves: server ${text(counts.serverKeys)} · zen ${text(counts.zenKeys)} · go ${text(counts.goKeys)} · proxies ${text(counts.proxies)}`,
    )
    const metrics = result.monitor?.metrics ?? result.monitor ?? {}
    const entries = Object.entries(metrics as Record<string, unknown>)
      .filter(([, value]) => typeof value === "number" || typeof value === "string")
      .slice(0, 12)
    if (entries.length) rows.push("métricas: " + entries.map(([key, value]) => `${key}=${text(value)}`).join(" "))
    return rows
  }
  if (verb === "login") return [`sessão admin aberta: ${text(result.base)} (${text(result.username)})`]
  if (verb === "logout") return ["sessão admin encerrada e cache local removido"]
  if (verb === "logs") {
    const rows: string[] = []
    const events = result.logs?.events
    if (Array.isArray(events)) for (const event of events) rows.push(JSON.stringify(event))
    if (events?.length === 0) rows.push("(sem eventos)")
    if (result.logs?.gap) rows.push(`gap: ${JSON.stringify(result.logs.gap)}`)
    return rows
  }
  if (verb === "keys-create" && result.result?.key) {
    return [`chave criada (copie agora, não será mostrada de novo): ${result.result.key}`]
  }
  return [JSON.stringify(result, null, 2)]
}

async function run(verb: string, input: any) {
  const base = opts(input)
  const after = Option.getOrUndefined(input.after) as string | undefined
  const limit = Option.getOrUndefined(input.limit) as string | undefined
  const id = Option.getOrUndefined(input.id) as string | undefined
  const name = Option.getOrUndefined(input.name) as string | undefined
  const value = Option.getOrUndefined(input.value) as string | undefined
  const model = Option.getOrUndefined(input.model) as string | undefined
  const group = Option.getOrUndefined(input.group) as string | undefined
  const file = Option.getOrUndefined(input.file) as string | undefined

  switch (verb) {
    case "snapshot":
      return adminSnapshot(base)
    case "login":
      return adminLogin(base)
    case "logout":
      return adminLogout(base)
    case "session":
    case "auth-session":
      return adminAuthSession(base)
    case "config":
      return adminConfig(base)
    case "config-set":
      return adminPutConfig({ ...base, update: readBody(file) })
    case "reveal":
      return adminReveal({ ...base, revealPassword: required(Option.getOrUndefined(input.revealPassword) as string | undefined, "--reveal-password") })
    case "account": {
      const current = Option.getOrUndefined(input.currentPassword) as string | undefined
      const next = Option.getOrUndefined(input.newPassword) as string | undefined
      const body = file
        ? (readBody(file) as { current_password?: string; username?: string; new_password?: string })
        : { current_password: required(current, "--current-password"), ...(next ? { new_password: next } : {}) }
      return adminAccount({ ...base, account: body as any })
    }
    case "monitor":
      return adminMonitor(base)
    case "quotas":
      return adminQuotas(base)
    case "rotation":
      return adminRotation(base)
    case "rotation-set":
      return adminRotationSave({ ...base, rotation: readBody(file) })
    case "rotation-select":
      return adminRotationSelect({ ...base, group: required(group, "--group"), model: required(model, "--model") })
    case "keys":
      return adminKeys(base)
    case "keys-create":
      return adminKeysCreate({ ...base, name, value })
    case "keys-update":
      return adminKeysUpdate({
        ...base,
        id: required(id, "--id"),
        name,
        enabled: parseBool(Option.getOrUndefined(input.enabled) as string | undefined, "--enabled"),
      })
    case "keys-delete":
      return adminKeysDelete({ ...base, id: required(id, "--id") })
    case "models":
      return adminAvailability(base)
    case "models-probe":
      return adminModelsProbe(base)
    case "models-restore":
      return adminModelsRestore({ ...base, model: required(model, "--model") })
    case "models-manual":
      return adminModelsManual({
        ...base,
        model: required(model, "--model"),
        manual: parseBoolRequired(Option.getOrUndefined(input.manual) as string | undefined, "--manual"),
      })
    case "debug-models":
      return adminDebugModels(base)
    case "debug-inference":
      return adminDebugInference({ ...base, body: readBody(file) })
    case "oauth-status":
      return adminOAuthStatus({ ...base, plan: plan(Option.getOrUndefined(input.plan) as string | undefined) })
    case "oauth-start":
      return adminOAuthStart({
        ...base,
        plan: plan(Option.getOrUndefined(input.plan) as string | undefined),
        acknowledgePayg: input.acknowledgePayg === true,
      })
    case "oauth-poll":
      return adminOAuthPoll({
        ...base,
        plan: plan(Option.getOrUndefined(input.plan) as string | undefined),
        id: required(id, "--id"),
        organizationID: Option.getOrUndefined(input.organizationID) as string | undefined,
      })
    case "oauth-cancel":
      return adminOAuthCancel({ ...base, plan: plan(Option.getOrUndefined(input.plan) as string | undefined) })
    case "oauth-disconnect":
      return adminOAuthDisconnect({ ...base, plan: plan(Option.getOrUndefined(input.plan) as string | undefined) })
    case "logs":
      return adminLogs({ ...base, after, limit })
    case "reload":
      return adminReload(base)
    case "proxy-check":
      return adminProxyCheck({ ...base, url: Option.getOrUndefined(input.url) as string | undefined })
    default:
      throw new AdminError(`unknown admin verb: ${verb}`, "unknown_verb")
  }
}

const handler = Effect.fn("cli.opencode2api.admin")(function* (
  input: Runtime.Input<typeof Commands.commands.opencode2api.commands.admin>,
) {
  const verb = (Option.getOrUndefined(input.verb) ?? "snapshot").trim().toLowerCase()
  const result = yield* Effect.tryPromise({
    try: () => run(verb, input),
    catch: (cause) => cause,
  })
  if (input.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + EOL)
    return
  }
  process.stdout.write(human(verb, result).join(EOL) + EOL)
})

export default Runtime.handler(Commands.commands.opencode2api.commands.admin, (input) =>
  handler(input).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        const message = error instanceof Error ? error.message : String(error)
        process.stderr.write(`2api admin: ${message}${EOL}`)
        process.exitCode = 1
      }),
    ),
  ),
)
