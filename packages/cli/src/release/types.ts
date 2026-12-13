export type ReleasePackage = {
  id: string
  name?: string
  os: "linux" | "windows" | "macos" | string
  arch: "x64" | "arm64" | string
  distro?: string
  compatibleDistros?: string[]
  version: string
  url: string
  sha256: string
  signature?: string
  size?: number | null
  status?: string
  manifest?: string
  packageName?: string
}

export type ReleaseIndex = {
  schemaVersion: 1
  kind: "makai-release-index"
  name?: string
  repository?: string
  releaseBase?: string
  channel?: string
  version?: string
  notes?: string
  packages: ReleasePackage[]
}

export type ReleaseTargetManifest = {
  schemaVersion: 1
  kind: "makai-release-target"
  id: string
  os: string
  arch: string
  distro: string
  compatibleDistros: string[]
  packageName: string
  notes?: string
  includes: Array<{ id: string; source: string; required: boolean; description?: string }>
  systemDeps?: { manager: string; check?: string; packages: string[] }
  externalDepsProfile?: string
  runtime?: Record<string, string>
  permissions?: { requiresSudoForSystemDeps?: boolean; requiresAdmin?: boolean }
  validation?: { files?: string[]; commands?: string[]; functional?: string[] }
  install?: { strategy?: string; atomic?: boolean; tempExtract?: boolean }
}

export type ReleaseInstallState = {
  schemaVersion: 1
  updatedAt: string
  selectedPackageId?: string
  installedVersion?: string
  installedPackageId?: string
  status: "not-installed" | "planned" | "installed" | "invalid" | "update-available" | "unknown"
  history: Array<{
    at: string
    action: "plan" | "install" | "validate" | "rollback" | "repair"
    packageId?: string
    version?: string
    ok: boolean
    detail?: string
  }>
}
