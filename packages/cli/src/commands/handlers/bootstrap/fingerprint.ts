import { EOL } from "node:os"
import { Effect } from "effect"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"

export default Runtime.handler(
  (Commands.commands.bootstrap.commands as any).fingerprint,
  Effect.fn("cli.bootstrap.fingerprint")(function* (input: any) {
    const { listFingerprints, readFingerprint, diffFingerprints, summarizeFingerprint } = yield* Effect.promise(() => import("../../../fingerprint"))
    if (input.id && input.compare) {
      const a = readFingerprint(String(input.id))
      const b = readFingerprint(String(input.compare))
      if (!a || !b) {
        process.stderr.write(`fingerprint não encontrado${EOL}`)
        process.exitCode = 1
        return
      }
      const out = diffFingerprints(a, b)
      process.stdout.write(JSON.stringify(out, null, 2) + EOL)
      return
    }
    if (input.id) {
      const rec = readFingerprint(String(input.id))
      if (!rec) { process.stderr.write(`fingerprint não encontrado: ${input.id}${EOL}`); process.exitCode = 1; return }
      process.stdout.write(JSON.stringify(input.summary ? summarizeFingerprint(rec) : rec, null, 2) + EOL)
      return
    }
    const items = listFingerprints(Number(input.limit ?? 20)).map((r: any) => summarizeFingerprint(r))
    if (input.json) { process.stdout.write(JSON.stringify(items, null, 2) + EOL); return }
    const lines = items.map((r: any) => `${r.startedAt} ${r.ok ? "ok" : "fail"} ${r.kind} ${r.id} ${r.result ?? ""}${r.selectedPackage ? ` pkg=${r.selectedPackage}` : ""} missing=${r.missing} errors=${r.errors}`)
    process.stdout.write((lines.join(EOL) || "no fingerprints") + EOL)
  }),
)
