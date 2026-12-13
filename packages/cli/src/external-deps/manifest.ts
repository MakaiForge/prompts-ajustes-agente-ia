import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import type { ExternalManifest, ExternalReleaseIndex } from "./types"

export function readJsonFile<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T
}

export function loadExternalIndex(file: string): ExternalReleaseIndex {
  const v = readJsonFile<any>(file)
  if (v?.schemaVersion !== 1 || v?.kind !== "makai-external-deps-index") throw new Error(`index inválido: ${file}`)
  if (!Array.isArray(v.packages)) throw new Error(`index sem packages: ${file}`)
  return v as ExternalReleaseIndex
}

export function loadExternalManifest(file: string): ExternalManifest {
  const v = readJsonFile<any>(file)
  if (v?.schemaVersion !== 1 || v?.kind !== "makai-external-deps-manifest") throw new Error(`manifest inválido: ${file}`)
  if (!v.platform || !Array.isArray(v.dependencies)) throw new Error(`manifest incompleto: ${file}`)
  return v as ExternalManifest
}

export function validateManifest(m: ExternalManifest) {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const d of m.dependencies) {
    if (!d.id) errors.push("dependency sem id")
    if (seen.has(d.id)) errors.push(`dependency duplicada: ${d.id}`)
    seen.add(d.id)
    if (!d.version) errors.push(`${d.id}: sem version`)
    if (!Array.isArray(d.platforms) || !d.platforms.includes(m.platform)) errors.push(`${d.id}: platform incompatível`)
    for (const a of d.artifacts ?? []) {
      if (!a.id || !a.url) errors.push(`${d.id}: artifact inválido`)
      if (!a.sha256 || a.sha256 === "RELEASE_SHA256_REQUIRED") errors.push(`${d.id}:${a.id}: sha256 ausente`)
      if (!["raw","zip","tar.gz","tar.xz"].includes(a.format)) errors.push(`${d.id}:${a.id}: format inválido`)
    }
  }
  return { ok: errors.length === 0, errors }
}

export type PlatformSelector = {
  os: string
  arch: string
  platform: string
  distro?: string
  distroId?: string
  distroLike?: string[]
  distroVersion?: string
}

function normalizeDistro(id?: string) {
  return (id ?? "").trim().toLowerCase()
}

export function selectPackageForPlatform(index: ExternalReleaseIndex, platformOrSelector: string | PlatformSelector, distro?: string) {
  const sel: PlatformSelector = typeof platformOrSelector === "string"
    ? { os: platformOrSelector.split("-")[0] ?? "", arch: platformOrSelector.split("-")[1] ?? "", platform: platformOrSelector, distro }
    : platformOrSelector

  const candidates = index.packages.filter((p: any) => {
    if (p.platform && p.platform !== sel.platform) return false
    if (p.os && p.os !== sel.os) return false
    if (p.arch && p.arch !== sel.arch) return false
    return true
  })
  if (!candidates.length) return undefined

  const aliases = new Set([sel.distro, sel.distroId, ...(sel.distroLike ?? [])].map(normalizeDistro).filter(Boolean))
  if (aliases.size > 0) {
    const byDistro = candidates.find((p: any) => {
      const list = Array.isArray(p.compatibleDistros) ? p.compatibleDistros : []
      return list.map(normalizeDistro).some((d: string) => aliases.has(d))
    })
    if (byDistro) return byDistro
    // No cross-distro fallback. A distro-specific package must be selected explicitly.
    return undefined
  }

  // No distro info: only safe when there is a single non-ambiguous candidate.
  return candidates.length === 1 ? candidates[0] : undefined
}

export function resolveManifestPath(assetsRoot: string, platform: string) {
  const p = path.join(assetsRoot, "external-deps", `manifest.${platform}.json`)
  return existsSync(p) ? p : undefined
}
