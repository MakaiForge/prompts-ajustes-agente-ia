import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

function c(on: boolean, code: string, s: string) { return on ? `\x1b[${code}m${s}\x1b[0m` : s }
function bar(pct: number, width = 24, on = true) {
  const p = Math.max(0, Math.min(100, pct))
  const n = Math.round((p / 100) * width)
  return `[${"#".repeat(n)}${"-".repeat(Math.max(0, width - n))}] ${String(p).padStart(3)}%`
}

export default Runtime.handler(
  (Commands.commands.bootstrap.commands as any).ui,
  Effect.fn("cli.bootstrap.ui")(function* (input: any) {
    const color = process.stdout.isTTY && !process.env.NO_COLOR
    const { readBootstrapState, readBootstrapProgress, getDataHome } = yield* Effect.promise(() => import("../../../bootstrap"))
    const { planExternalDeps } = yield* Effect.promise(() => import("../../../external-deps"))
    const { planRelease } = yield* Effect.promise(() => import("../../../release"))
    const { listFingerprints, summarizeFingerprint } = yield* Effect.promise(() => import("../../../fingerprint"))
    const assetsRoot = new URL("../../../../assets/", import.meta.url).pathname
    const dataHome = getDataHome()
    const state = readBootstrapState() as any
    const progress = readBootstrapProgress() as any
    const ext = planExternalDeps({ assetsRoot, dataHome })
    const rel = yield* Effect.promise(() => planRelease({ assetsRoot }))
    const fps = listFingerprints(5).map((r: any) => summarizeFingerprint(r))

    const lines: string[] = []
    const title = (s: string) => lines.push(c(color, "1;38;2;167;139;250", s))
    const label = (k: string, v: string, ok?: boolean) => lines.push(`  ${c(color,"2",k.padEnd(18))} ${ok === true ? c(color,"32",v) : ok === false ? c(color,"33",v) : v}`)

    title("Makai Bootstrap")
    label("estado", progress?.type ?? (state ? "ready" : "unknown"), progress?.type === "error" ? false : true)
    label("dataHome", dataHome)
    label("sistema", [ext.sys.platformKey, ext.sys.distro, ext.sys.distroVersion, ext.sys.packageManager].filter(Boolean).join(" · "), true)
    lines.push("")

    title("Componentes (bootstrap)")
    const comps = Object.entries(state?.components ?? {}) as Array<[string, any]>
    if (!comps.length) lines.push(c(color,"2","  (sem estado)"))
    for (const [id, comp] of comps.slice(0, 30)) label(id, comp?.ok ? "ok" : (comp?.skipped ? "pendente" : "falha"), !!comp?.ok)
    lines.push("")

    title("Dependências externas (Categoria B)")
    for (const a of ext.actions.slice(0, 20)) {
      const ok = a.action === "skip"
      label(a.dep.id, `${a.action} ${a.dep.version} (${a.reason})`, ok)
    }
    if (!ext.actions.length) lines.push(c(color,"2","  (sem manifesto)"))
    lines.push("")

    title("Release / distribuição")
    label("selecionado", rel.selected ? `${rel.selected.id} @ ${rel.selected.version}` : "nenhum", !!rel.selected)
    label("update", rel.updateAvailable ? "disponível" : "não", !rel.updateAvailable)
    for (const w of rel.warnings) lines.push(`  ${c(color,"33","!")} ${w}`)
    for (const e of rel.errors) lines.push(`  ${c(color,"31","x")} ${e}`)
    lines.push("")

    title("Progresso")
    if (progress) {
      label("fase", `${progress.phase ?? "-"} ${progress.component ?? ""}`.trim())
      label("mensagem", progress.message ?? "-")
      if (typeof progress.percent === "number") lines.push(`  ${bar(progress.percent, 28, color)}`)
      if (typeof progress.bytesDone === "number") {
        const mb = (n: number) => (n / 1024 / 1024).toFixed(1) + " MB"
        const total = typeof progress.bytesTotal === "number" ? ` / ${mb(progress.bytesTotal)}` : ""
        const speed = typeof progress.speedBps === "number" ? ` · ${(progress.speedBps/1024/1024).toFixed(1)} MB/s` : ""
        const eta = typeof progress.etaSec === "number" ? ` · ETA ${Math.max(0, Math.round(progress.etaSec))}s` : ""
        label("download", `${mb(progress.bytesDone)}${total}${speed}${eta}`)
      }
    } else {
      lines.push(c(color,"2","  (sem progresso ativo)"))
    }
    lines.push("")

    title("Fingerprints recentes")
    if (!fps.length) lines.push(c(color,"2","  (nenhum)"))
    for (const fp of fps) lines.push(`  ${fp.ok ? c(color,"32","ok") : c(color,"31","fail")} ${fp.startedAt} ${fp.kind} ${fp.result ?? ""} missing=${fp.missing} errors=${fp.errors}`)

    lines.push("")
    lines.push(c(color,"2","Ações: makai bootstrap status | bootstrap external --action plan|validate|install | bootstrap release --action plan | bootstrap fingerprint --json"))
    process.stdout.write(lines.join(EOL) + EOL)
  }),
)
