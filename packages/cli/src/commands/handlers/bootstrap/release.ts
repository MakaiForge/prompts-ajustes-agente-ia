import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  Commands.commands.bootstrap.commands.release,
  Effect.fn("cli.bootstrap.release")(function* (input) {
    const { planRelease, installReleasePackageFromFile, planPublish } = yield* Effect.promise(() => import("../../../release"))
    const assetsRoot = new URL("../../../../assets/", import.meta.url).pathname
    const source = (input as any).source as string | undefined
    const action = input.action as string

    if (action === "plan" || action === "validate") {
      const plan = yield* Effect.promise(() => planRelease({ assetsRoot, source }))
      if (input.json) {
        process.stdout.write(JSON.stringify(plan, null, 2) + EOL)
      } else {
        const lines = [
          `system ${plan.system.platformKey} ${plan.system.distro ?? ""} ${plan.system.distroVersion ?? ""}`.trim(),
          `selected ${plan.selected?.id ?? "none"} ${plan.selected?.version ?? ""}`.trim(),
          `target ${plan.target?.packageName ?? "none"}`,
          `updateAvailable ${plan.updateAvailable ?? false}`,
          ...plan.warnings.map((w) => `warning ${w}`),
          ...plan.errors.map((e) => `error ${e}`),
        ]
        process.stdout.write(lines.join(EOL) + EOL)
      }
      if (!plan.ok || (action === "validate" && !plan.ok)) process.exitCode = 1
      return
    }

    if (action === "publish-plan" || action === "publish") {
      const packageFile = (input as any).packageFile as string | undefined
      const plan = yield* Effect.promise(() => planRelease({ assetsRoot, source }))
      const selected = plan.selected
      const artifacts = packageFile && selected ? [{ packageId: selected.id, file: packageFile, signatureFile: (input as any).signatureFile as string | undefined }] : []
      const res = yield* Effect.promise(() => planPublish({
        assetsRoot,
        indexPath: source,
        artifacts,
        repo: (input as any).repo as string | undefined,
        tag: (input as any).tag as string | undefined,
        mode: action === "publish" ? "publish" : "plan",
        allowPublish: action === "publish" ? Boolean((input as any).allowPublish) : false,
      }))
      // attach local plan context
      const out = { ...res, plan: { ok: plan.ok, selected: plan.selected?.id, version: plan.selected?.version, warnings: plan.warnings, errors: plan.errors } }
      if (input.json) process.stdout.write(JSON.stringify(out, null, 2) + EOL)
      else {
        process.stdout.write(`ok ${res.ok}${EOL}`)
        process.stdout.write(`releaseAction ${res.releaseAction ?? "none"}${EOL}`)
        for (const n of res.notes) process.stdout.write(`note ${n}${EOL}`)
        for (const w of res.warnings) process.stderr.write(`warning ${w}${EOL}`)
        for (const e of res.errors) process.stderr.write(`error ${e}${EOL}`)
      }
      if (!res.ok) process.exitCode = 1
      return
    }

    const packageFile = (input as any).packageFile as string | undefined
    if (!packageFile) {
      process.stderr.write(`--package-file é obrigatório para install (sem download automático)${EOL}`)
      process.exitCode = 1
      return
    }
    const res = yield* Effect.promise(() => installReleasePackageFromFile({
      assetsRoot,
      source,
      packageFile,
      signaturePath: (input as any).signatureFile as string | undefined,
      publicKeyPath: (input as any).publicKeyFile as string | undefined,
      dryRun: input.dryRun,
    }))
    if (input.json) process.stdout.write(JSON.stringify(res, null, 2) + EOL)
    else {
      process.stdout.write(`ok ${res.ok}${EOL}`)
      for (const e of (res as any).errors ?? []) process.stderr.write(`error ${e}${EOL}`)
    }
    if (!res.ok) process.exitCode = 1
  }),
)
