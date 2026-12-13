import type { ReleaseIndex, ReleasePackage } from "./types"

export type SystemSelector = {
  os: string
  arch: string
  distro?: string
  distroId?: string
  distroLike?: string[]
  distroVersion?: string
}

function norm(v?: string) {
  return (v ?? "").trim().toLowerCase()
}

export function selectReleasePackage(index: ReleaseIndex, sys: SystemSelector): ReleasePackage | undefined {
  const candidates = index.packages.filter((p) => {
    if (norm(p.os) !== norm(sys.os)) return false
    if (norm(p.arch) !== norm(sys.arch)) return false
    return true
  })
  if (!candidates.length) return undefined

  const aliases = new Set([sys.distro, sys.distroId, ...(sys.distroLike ?? [])].map(norm).filter(Boolean))
  if (norm(sys.os) === "linux") {
    if (aliases.size === 0) return undefined
    const match = candidates.find((p) => {
      const list = [p.distro, ...(p.compatibleDistros ?? [])].map(norm).filter(Boolean)
      return list.some((d) => aliases.has(d))
    })
    return match
  }

  // windows/macos: distro field may be "windows"/"macos"; aliases may be empty.
  if (aliases.size > 0) {
    const match = candidates.find((p) => {
      const list = [p.distro, ...(p.compatibleDistros ?? [])].map(norm).filter(Boolean)
      return list.some((d) => aliases.has(d))
    })
    if (match) return match
  }
  return candidates.length === 1 ? candidates[0] : undefined
}

export function explainReleaseSelection(index: ReleaseIndex, sys: SystemSelector) {
  const selected = selectReleasePackage(index, sys)
  const aliases = [sys.distro, sys.distroId, ...(sys.distroLike ?? [])].map(norm).filter(Boolean)
  return {
    system: sys,
    aliases,
    selectedId: selected?.id,
    selected,
    candidates: index.packages.filter((p) => norm(p.os) === norm(sys.os) && norm(p.arch) === norm(sys.arch)).map((p) => p.id),
  }
}
