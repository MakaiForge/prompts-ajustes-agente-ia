import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import type { ReleaseIndex, ReleaseTargetManifest } from "./types"

export function readJsonFile<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T
}

export function loadReleaseIndex(file: string): ReleaseIndex {
  const v = readJsonFile<any>(file)
  if (v?.schemaVersion !== 1 || v?.kind !== "makai-release-index") throw new Error(`release index inválido: ${file}`)
  if (!Array.isArray(v.packages)) throw new Error(`release index sem packages: ${file}`)
  return v as ReleaseIndex
}

export async function loadReleaseIndexSource(source: string): Promise<ReleaseIndex> {
  if (/^https:\/\//i.test(source)) {
    const res = await fetch(source)
    if (!res.ok) throw new Error(`falha ao buscar release index (${res.status}): ${source}`)
    const v = await res.json() as any
    if (v?.schemaVersion !== 1 || v?.kind !== "makai-release-index" || !Array.isArray(v?.packages)) {
      throw new Error(`release index remoto inválido: ${source}`)
    }
    return v as ReleaseIndex
  }
  return loadReleaseIndex(source)
}

export function loadReleaseTarget(file: string): ReleaseTargetManifest {
  const v = readJsonFile<any>(file)
  if (v?.schemaVersion !== 1 || v?.kind !== "makai-release-target") throw new Error(`release target inválido: ${file}`)
  if (!v.id || !v.os || !v.arch || !v.distro) throw new Error(`release target incompleto: ${file}`)
  if (!Array.isArray(v.includes)) throw new Error(`release target sem includes: ${file}`)
  return v as ReleaseTargetManifest
}

export function validateReleaseIndex(index: ReleaseIndex) {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const p of index.packages) {
    if (!p.id) errors.push("package sem id")
    if (seen.has(p.id)) errors.push(`package duplicado: ${p.id}`)
    seen.add(p.id)
    if (!p.os || !p.arch) errors.push(`${p.id}: sem os/arch`)
    if (!p.version) errors.push(`${p.id}: sem version`)
    if (!p.url) errors.push(`${p.id}: sem url`)
    if (!p.sha256) errors.push(`${p.id}: sem sha256`)
    if (p.os === "linux" && !p.distro) errors.push(`${p.id}: distro linux obrigatória`)
  }
  return { ok: errors.length === 0, errors }
}

export function validateReleaseTarget(target: ReleaseTargetManifest) {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const inc of target.includes) {
    if (!inc.id) errors.push("include sem id")
    if (ids.has(inc.id)) errors.push(`include duplicado: ${inc.id}`)
    ids.add(inc.id)
    if (!inc.source) errors.push(`${inc.id}: sem source`)
  }
  return { ok: errors.length === 0, errors }
}

export function resolveReleaseTargetPath(assetsRoot: string, rel: string) {
  const p = path.isAbsolute(rel) ? rel : path.join(assetsRoot, "release", rel)
  return existsSync(p) ? p : undefined
}
