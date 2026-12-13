import { existsSync, statSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { sha256File } from "./manager"
import { loadReleaseIndex, validateReleaseIndex } from "./manifest"
import type { ReleaseIndex } from "./types"

export type PublishMode = "plan" | "validate" | "publish"

export type PublishInput = {
  assetsRoot: string
  indexPath?: string
  artifacts: Array<{ packageId: string; file: string; signatureFile?: string }>
  repo?: string // owner/repo
  tag?: string
  mode: PublishMode
  allowPublish?: boolean
  notes?: string
  draft?: boolean
  prerelease?: boolean
}

export type PublishReport = {
  ok: boolean
  mode: PublishMode
  repo?: string
  tag?: string
  indexPath: string
  errors: string[]
  warnings: string[]
  assets: Array<{
    packageId: string
    file: string
    exists: boolean
    size?: number
    sha256?: string
    signatureFile?: string
    signatureExists?: boolean
    indexUrl?: string
    indexSha256?: string
    matchesIndexSha256?: boolean | null
    publishReady: boolean
    uploaded?: boolean
  }>
  missingAssets: string[]
  releaseAction?: "none" | "create-release" | "upload-assets" | "blocked" | "published" | "planned"
  notes: string[]
  gh?: { available: boolean; authenticated?: boolean; repo?: string }
}

function hasGh() {
  return spawnSync("gh", ["--version"], { encoding: "utf8" }).status === 0
}
function ghAuthed() {
  const r = spawnSync("gh", ["auth", "status"], { encoding: "utf8" })
  return r.status === 0
}
function sanitize(s: string) {
  // never include tokens
  return String(s || "").replace(/(ghp_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|Bearer\s+[A-Za-z0-9._-]+)/g, "[REDACTED]")
}

export async function planPublish(input: PublishInput): Promise<PublishReport> {
  const indexPath = input.indexPath ?? path.join(input.assetsRoot, "release", "index.json")
  const errors: string[] = []
  const warnings: string[] = []
  const notes: string[] = []
  let index: ReleaseIndex | undefined
  try { index = loadReleaseIndex(indexPath) } catch (e) { errors.push(e instanceof Error ? e.message : String(e)) }
  if (index) {
    const iv = validateReleaseIndex(index)
    errors.push(...iv.errors)
  }
  const repo = input.repo ?? index?.repository?.replace(/^https?:\/\/github\.com\//, "")
  const perPackageTag = input.artifacts.length === 1 ? index?.packages.find((p) => p.id === input.artifacts[0].packageId)?.releaseTag : undefined
  const tag = input.tag ?? perPackageTag ?? (index?.version ? `bootstrap-v${index.version}` : undefined)
  if (!repo) errors.push("repo não definido (owner/repo)")
  if (!tag) errors.push("tag/versão não definida")

  const assets: PublishReport["assets"] = []
  for (const a of input.artifacts) {
    const pkg = index?.packages.find((p) => p.id === a.packageId)
    const exists = existsSync(a.file)
    const item: PublishReport["assets"][number] = {
      packageId: a.packageId,
      file: a.file,
      exists,
      signatureFile: a.signatureFile,
      signatureExists: a.signatureFile ? existsSync(a.signatureFile) : undefined,
      indexUrl: pkg?.url,
      indexSha256: pkg?.sha256,
      matchesIndexSha256: null,
      publishReady: false,
    }
    if (!pkg) { errors.push(`package não encontrado no index: ${a.packageId}`); assets.push(item); continue }
    if (!exists) { errors.push(`arquivo ausente: ${a.file}`); assets.push(item); continue }
    const st = statSync(a.file)
    item.size = st.size
    item.sha256 = await sha256File(a.file)
    item.matchesIndexSha256 = pkg.sha256 && !pkg.sha256.includes("RELEASE_SHA256_REQUIRED") ? pkg.sha256.toLowerCase() === item.sha256.toLowerCase() : null
    if (item.matchesIndexSha256 === false) errors.push(`sha256 diverge do index para ${a.packageId}`)
    if (pkg.url?.includes("RELEASE_URL_REQUIRED")) warnings.push(`${a.packageId}: URL placeholder no index (atualizar após publicação)`)
    if (pkg.sha256?.includes("RELEASE_SHA256_REQUIRED")) warnings.push(`${a.packageId}: SHA256 placeholder no index`)
    if (!a.signatureFile) warnings.push(`${a.packageId}: assinatura não fornecida (opcional se não houver chave publicada)`)
    item.publishReady = exists && !!item.sha256 && !!repo && !!tag
    assets.push(item)
  }

  const missingAssets = (index?.packages ?? []).filter((p) => !input.artifacts.some((a) => a.packageId === p.id)).map((p) => p.id)
  if (missingAssets.length) warnings.push(`pacotes do index sem artifact informado: ${missingAssets.join(", ")}`)

  const gh = { available: hasGh(), authenticated: false as boolean | undefined, repo }
  if (gh.available) gh.authenticated = ghAuthed()

  let releaseAction: PublishReport["releaseAction"] = "none"
  if (input.mode === "publish") {
    if (input.artifacts.length === 0) {
      errors.push("publicação bloqueada: nenhum artifact informado (--package-file/--artifact). Nenhum envio será feito.")
      releaseAction = "blocked"
    } else if (!input.allowPublish) {
      errors.push("publicação bloqueada: allowPublish não autorizado (dry-run seguro por padrão)")
      releaseAction = "blocked"
      notes.push("Para publicar: --allow-publish com gh autenticado (gh auth login/SSH) ou GITHUB_TOKEN no ambiente; sem exibir segredo.")
    } else if (!gh.available) {
      errors.push("publicação bloqueada: gh CLI não encontrado")
      releaseAction = "blocked"
    } else if (!gh.authenticated) {
      errors.push("publicação bloqueada: gh não autenticado (use gh auth login ou SSH/token no ambiente)")
      releaseAction = "blocked"
    } else if (errors.length > 0) {
      releaseAction = "blocked"
    } else {
      // Real publish via gh. Never print tokens.
      releaseAction = "planned"
      notes.push(`Publicando via gh em ${repo} tag ${tag}`)
      // Check if release exists
      const view = spawnSync("gh", ["release", "view", tag!, "--repo", repo!], { encoding: "utf8" })
      if (view.status !== 0) {
        const createArgs = ["release", "create", tag!, "--repo", repo!, "--title", `Makai Bootstrap ${index?.version ?? tag}`, "--notes", input.notes ?? `Makai Bootstrap ${index?.version ?? tag}`]
        if (input.draft) createArgs.push("--draft")
        if (input.prerelease) createArgs.push("--prerelease")
        for (const a of assets) { createArgs.push(a.file); if (a.signatureFile && a.signatureExists) createArgs.push(a.signatureFile) }
        const cr = spawnSync("gh", createArgs, { encoding: "utf8" })
        if (cr.status !== 0) {
          errors.push(`gh release create falhou: ${sanitize(cr.stderr || cr.stdout).slice(0, 500)}`)
          releaseAction = "blocked"
        } else {
          releaseAction = "published"
          for (const a of assets) a.uploaded = true
          notes.push(`release criada: ${repo} ${tag}`)
        }
      } else {
        // upload assets to existing release
        const upArgs = ["release", "upload", tag!, "--repo", repo!, "--clobber"]
        for (const a of assets) { upArgs.push(a.file); if (a.signatureFile && a.signatureExists) upArgs.push(a.signatureFile) }
        const ur = spawnSync("gh", upArgs, { encoding: "utf8" })
        if (ur.status !== 0) {
          errors.push(`gh release upload falhou: ${sanitize(ur.stderr || ur.stdout).slice(0, 500)}`)
          releaseAction = "blocked"
        } else {
          releaseAction = "published"
          for (const a of assets) a.uploaded = true
          notes.push(`assets enviados: ${repo} ${tag}`)
        }
      }

      // post-publish verification (read back)
      if (releaseAction === "published") {
        const vr = spawnSync("gh", ["release", "view", tag!, "--repo", repo!, "--json", "tagName,assets,url,name"], { encoding: "utf8" })
        if (vr.status === 0) notes.push(`verificação: release visível (${sanitize(vr.stdout).slice(0, 500)})`)
        else warnings.push(`não foi possível confirmar release via gh view: ${sanitize(vr.stderr || vr.stdout).slice(0, 300)}`)
      }
    }
  } else {
    notes.push("Modo sem efeitos: nenhuma release criada, nenhum asset enviado.")
    if (!gh.available) warnings.push("gh CLI não encontrado (publicação real exigirá gh autenticado)")
    else if (!gh.authenticated) warnings.push("gh não autenticado (publicação real exigirá gh auth login/SSH/token)")
  }

  return { ok: errors.length === 0 && (input.mode !== "publish" || releaseAction === "published"), mode: input.mode, repo, tag, indexPath, errors, warnings, assets, missingAssets, releaseAction, notes, gh }
}

export async function publishRelease(input: PublishInput) {
  return planPublish({ ...input, mode: "publish" })
}
