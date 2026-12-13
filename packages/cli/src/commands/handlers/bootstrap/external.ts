import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.external,
  Effect.fn("cli.bootstrap.external")(function* (input) {
    const { planExternalDeps, validateExternalDeps, installExternalDeps } = yield* Effect.promise(() => import("../../../external-deps"))
    const { getDataHome } = yield* Effect.promise(() => import("../../../bootstrap"))
    const dataHome = getDataHome()
    // resolve assets root relative to this package (dist/assets or source assets)
    const assetsRoot = new URL("../../../../assets/", import.meta.url).pathname

    const idsRaw = (input as any).ids
    const ids = typeof idsRaw === "string" && idsRaw.trim() ? idsRaw.split(",").map((s: string) => s.trim()).filter(Boolean) : undefined

    if (input.action === "plan") {
      const plan = planExternalDeps({ assetsRoot, dataHome })
      if (input.json) {
        process.stdout.write(JSON.stringify(plan, null, 2) + EOL)
        return
      }
      const lines: string[] = []
      lines.push(`system ${plan.sys.platformKey} ${plan.sys.distro ?? ""} ${plan.sys.distroVersion ?? ""}`.trim())
      for (const a of plan.actions) lines.push(`${a.action} ${a.dep.id} ${a.dep.version} :: ${a.reason}`)
      for (const e of plan.errors) lines.push(`error ${e}`)
      process.stdout.write(lines.join(EOL) + EOL)
      return
    }

    if (input.action === "validate") {
      const res = yield* Effect.promise(() => validateExternalDeps({ assetsRoot, dataHome }))
      if (input.json) {
        process.stdout.write(JSON.stringify(res, null, 2) + EOL)
      } else {
        const lines = Object.values(res.result).map((r) => `${r.status} ${r.id} ${r.version ?? ""} ${r.detail ?? ""}`.trim())
        process.stdout.write(lines.join(EOL) + EOL)
      }
      if (!res.ok) process.exitCode = 1
      return
    }

    // install
    const res = yield* Effect.promise(() => installExternalDeps({
      assetsRoot,
      dataHome,
      ids,
      force: input.force,
      dryRun: input.dryRun,
      onEvent: (e) => {
        if (input.json) process.stdout.write(JSON.stringify(e) + EOL)
        else process.stderr.write(`[external-deps] ${e.phase} ${e.status} ${e.id} ${e.message ?? e.error?.message ?? ""}${EOL}`)
      },
    }))
    if (!input.json) process.stdout.write(`ok ${res.ok}${EOL}`)
    if (!res.ok) process.exitCode = 1
  }),
)
