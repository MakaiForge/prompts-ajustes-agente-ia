import { createHash } from "node:crypto"
import { createReadStream, existsSync, mkdirSync, rmSync, statSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { detectSystem } from "../external-deps/detect"
import { loadReleaseIndexSource, loadReleaseTarget, resolveReleaseTargetPath, validateReleaseIndex, validateReleaseTarget } from "./manifest"
import { selectReleasePackage } from "./select"
import { appendReleaseHistory, readReleaseState, acquireReleaseLock } from "./state"
import type { ReleaseIndex, ReleasePackage, ReleaseTargetManifest } from "./types"

export type ReleasePlan = {
  ok: boolean
  system: ReturnType<typeof detectSystem>
  source: string
  index?: ReleaseIndex
  selected?: ReleasePackage
  target?: ReleaseTargetManifest
  targetPath?: string
  errors: string[] 
  warnings: string[]
  updateAvailable?: boolean
  installedVersion?: string
}

export async function planRelease(opts: { assetsRoot: string; source?: string; index?: ReleaseIndex }) : Promise<ReleasePlan> {
  const sys = detectSystem()
  const source = opts.source ?? path.join(opts.assetsRoot, "release", "index.json")
  const errors: string[] = []
  const warnings: string[] = []
  let index = opts.index
  try {
    index = index ?? await loadReleaseIndexSource(source)
  } catch (e) {
    return { ok: false, system: sys, source, errors: [e instanceof Error ? e.message : String(e)], warnings }
  }
  const iv = validateReleaseIndex(index)
  errors.push(...iv.errors)
  const selected = selectReleasePackage(index, sys)
  if (!selected) {
    errors.push(`nenhum pacote de release compatível para ${sys.platformKey} distro=${sys.distro ?? sys.distroId ?? "?"}`)
    return { ok: false, system: sys, source, index, errors, warnings }
  }
  if (selected.url.includes("RELEASE_URL_REQUIRED") || selected.sha256.includes("RELEASE_SHA256_REQUIRED")) {
    warnings.push("pacote selecionado ainda é template (URL/SHA256/assinatura não publicados)")
  }
  let target: ReleaseTargetManifest | undefined
  let targetPath: string | undefined
  if (selected.manifest) {
    targetPath = resolveReleaseTargetPath(opts.assetsRoot, selected.manifest)
    if (!targetPath) errors.push(`manifesto do pacote não encontrado: ${selected.manifest}`)
    else {
      try {
        target = loadReleaseTarget(targetPath)
        const tv = validateReleaseTarget(target)
        errors.push(...tv.errors)
        if (target.id !== selected.id) errors.push(`target id divergente: index=${selected.id} target=${target.id}`)
        if (target.os !== selected.os || target.arch !== selected.arch) errors.push(`target os/arch divergente de ${selected.id}`)
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e))
      }
    }
  } else {
    errors.push(`pacote sem manifest: ${selected.id}`)
  }

  const state = readReleaseState()
  const installedVersion = state.installedVersion
  const updateAvailable = !!(state.installedPackageId && (state.installedPackageId !== selected.id || state.installedVersion !== selected.version))
  const ok = errors.length === 0
  return { ok, system: sys, source, index, selected, target, targetPath, errors, warnings, updateAvailable, installedVersion }
}

export async function sha256File(file: string) {
  return await new Promise<string>((resolve, reject) => {
    const h = createHash("sha256")
    const s = createReadStream(file)
    s.on("data", (c) => h.update(c))
    s.on("error", reject)
    s.on("end", () => resolve(h.digest("hex")))
  })
}

export function verifyReleaseSignature(opts: { artifactPath: string; signature?: string; publicKeyPath?: string }) {
  if (!opts.signature || opts.signature.includes("RELEASE_SIGNATURE_REQUIRED")) {
    return { ok: false, status: "missing" as const, detail: "assinatura ausente/placeholder (não validada)" }
  }
  // Real verification only when a local signature file and key are provided explicitly.
  // No key material is embedded.
  if (opts.publicKeyPath && existsSync(opts.publicKeyPath) && existsSync(opts.signature)) {
    // Try minisign first, then gpg.
    const minisign = spawnSync("minisign", ["-Vm", opts.artifactPath, "-x", opts.signature, "-p", opts.publicKeyPath], { encoding: "utf8" })
    if (minisign.status === 0) return { ok: true, status: "verified" as const, detail: "minisign ok" }
    const gpg = spawnSync("gpg", ["--verify", opts.signature, opts.artifactPath], { encoding: "utf8" })
    if (gpg.status === 0) return { ok: true, status: "verified" as const, detail: "gpg ok" }
    return { ok: false, status: "invalid" as const, detail: (minisign.stderr || gpg.stderr || minisign.stdout || gpg.stdout || "signature verify failed").trim().slice(0, 500) }
  }
  return { ok: false, status: "unverified" as const, detail: "assinatura presente mas verificação não executada (falta chave/arquivo local)" }
}

export async function verifyReleaseArtifact(pkg: ReleasePackage, file: string, opts?: { publicKeyPath?: string; signaturePath?: string }) {
  const st = statSync(file)
  const sha = await sha256File(file)
  const shaOk = !pkg.sha256.includes("RELEASE_SHA256_REQUIRED") && sha.toLowerCase() === pkg.sha256.toLowerCase()
  const sig = verifyReleaseSignature({ artifactPath: file, signature: opts?.signaturePath ?? pkg.signature, publicKeyPath: opts?.publicKeyPath })
  return {
    ok: shaOk && (sig.ok || sig.status === "missing" || sig.status === "unverified" ? false : true) ? false : shaOk && sig.status !== "invalid",
    sha256: sha,
    size: st.size,
    shaOk,
    signature: sig,
  }
}

export async function installReleasePackageFromFile(opts: {
  assetsRoot: string
  source?: string
  packageFile: string
  signaturePath?: string
  publicKeyPath?: string
  dryRun?: boolean
}) {
  const plan = await planRelease({ assetsRoot: opts.assetsRoot, source: opts.source })
  if (!plan.ok || !plan.selected) {
    appendReleaseHistory({ at: new Date().toISOString(), action: "plan", ok: false, detail: plan.errors.join("; ") })
    return { ok: false, plan, errors: plan.errors }
  }
  const lock = acquireReleaseLock()
  if (!lock) return { ok: false, plan, errors: ["lock de release ativo"] }
  try {
    appendReleaseHistory({ at: new Date().toISOString(), action: "plan", packageId: plan.selected.id, version: plan.selected.version, ok: true, detail: "selected" })
    if (plan.selected.sha256.includes("RELEASE_SHA256_REQUIRED")) {
      return { ok: false, plan, errors: ["SHA256 do pacote é placeholder; publicação/artefato real necessário"] }
    }
    if (!existsSync(opts.packageFile)) return { ok: false, plan, errors: [`arquivo de pacote não encontrado: ${opts.packageFile}`] }
    const verify = await verifyReleaseArtifact(plan.selected, opts.packageFile, { publicKeyPath: opts.publicKeyPath, signaturePath: opts.signaturePath })
    if (!verify.shaOk) return { ok: false, plan, errors: [`sha256 mismatch: esperado=${plan.selected.sha256} obtido=${verify.sha256}`], verify }
    if (verify.signature.status === "invalid") return { ok: false, plan, errors: [`assinatura inválida: ${verify.signature.detail}`], verify }
    // signature missing/unverified is reported but does not fake validation
    if (opts.dryRun) {
      return { ok: true, plan, verify, dryRun: true, warnings: [...plan.warnings, ...(verify.signature.ok ? [] : [verify.signature.detail])] }
    }
    // Real extraction/install is intentionally conservative: extract to temp dir only; no system mutation beyond release dir.
    const tmp = path.join(path.dirname(opts.packageFile), `.extract-${plan.selected.id}-${Date.now()}`)
    mkdirSync(tmp, { recursive: true })
    const unzip = spawnSync("unzip", ["-oq", opts.packageFile, "-d", tmp], { encoding: "utf8" })
    if (unzip.status !== 0) {
      rmSync(tmp, { recursive: true, force: true })
      return { ok: false, plan, errors: [`falha ao extrair pacote: ${unzip.stderr || unzip.stdout}`], verify }
    }
    appendReleaseHistory({ at: new Date().toISOString(), action: "install", packageId: plan.selected.id, version: plan.selected.version, ok: true, detail: `extracted:${tmp}` })
    return { ok: true, plan, verify, extractedTo: tmp, note: "Extração realizada em diretório temporário; instalação final/ativação controlada depende de integração de deploy autorizada." }
  } finally {
    lock()
  }
}
