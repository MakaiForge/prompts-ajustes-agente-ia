export type ExternalPlatform = {
  os: "linux" | "windows" | "macos"
  arch: "x64" | "arm64"
  distro?: string
  distroVersion?: string
}

export type ExternalArtifact = {
  id: string
  url: string
  sha256: string
  signature?: string
  size?: number
  format: "raw" | "zip" | "tar.gz" | "tar.xz"
}

export type ExternalDependency = {
  id: string
  name: string
  vendor?: string
  version: string
  category: "runtime" | "python" | "audio" | "tool" | "library" | "model" | "other"
  platforms: string[] // e.g. linux-x64, windows-x64
  required: boolean
  artifacts: ExternalArtifact[]
  dependsOn?: string[]
  usedBy?: string[] // MCP ids / features
  install?: { strategy: "extract" | "copy" | "script" | "system-package" | "uv" | "none"; target?: string; bins?: string[] }
  verify?: { type: "file" | "command"; values: string[] }
  notes?: string
}

export type ExternalReleaseIndex = {
  schemaVersion: 1
  kind: "makai-external-deps-index"
  name?: string
  repository?: string
  generatedAt?: string
  channel?: string
  version?: string
  releaseBase?: string
  notes?: string
  packages: Array<{
    id: string
    platform: string
    os?: string
    arch?: string
    distro?: string
    compatibleDistros?: string[]
    version: string
    url: string
    sha256: string
    signature?: string
    size?: number
    status?: string
    manifest?: string
    components: string[]
  }>
}

export type ExternalManifest = {
  schemaVersion: 1
  kind: "makai-external-deps-manifest"
  platform: string
  version: string
  dependencies: ExternalDependency[]
}

export type DepState = {
  id: string
  version?: string
  platform?: string
  status: "valid" | "missing" | "outdated" | "corrupted" | "misconfigured" | "degraded" | "unknown"
  path?: string
  sha256?: string
  installedAt?: string
  lastValidatedAt?: string
  detail?: string
}

export type BootstrapExternalState = {
  schemaVersion: 1
  platform?: string
  distro?: string
  distroVersion?: string
  arch?: string
  updatedAt: string
  dependencies: Record<string, DepState>
}
