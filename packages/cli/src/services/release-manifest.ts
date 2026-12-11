import { readFileSync } from "node:fs"

export type ReleaseArtifact = {
  id: string
  kind: "app" | "runtime" | "mcp" | "knowledge" | "component"
  os: "linux" | "windows" | "macos"
  arch: "x64" | "arm64"
  url: string
  sha256: string
  size: number
  signature?: string
  format?: "tar.gz" | "zip" | "raw"
  entrypoint?: string
}

export type ReleaseManifest = {
  schemaVersion: number
  product: "makai" | "makai-component" | "makai-runtime"
  channel: "stable" | "beta" | "dev"
  version: string
  publishedAt: string
  minCompatibleVersion?: string
  notesUrl?: string
  source?: { repository?: string; commit?: string; signature?: string }
  artifacts: ReleaseArtifact[]
}

const PRODUCTS = new Set(["makai", "makai-component", "makai-runtime"])
const CHANNELS = new Set(["stable", "beta", "dev"])
const KINDS = new Set(["app", "runtime", "mcp", "knowledge", "component"])
const OSES = new Set(["linux", "windows", "macos"])
const ARCHES = new Set(["x64", "arm64"])
const FORMATS = new Set(["tar.gz", "zip", "raw"])

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v)
}

export function validateReleaseManifest(input: unknown): { ok: boolean; errors: string[]; manifest?: ReleaseManifest } {
  const errors: string[] = []
  if (!isObj(input)) return { ok: false, errors: ["manifest must be an object"] }
  const m = input as Record<string, unknown>
  if (m.schemaVersion !== 1) errors.push("schemaVersion must be 1")
  if (typeof m.product !== "string" || !PRODUCTS.has(m.product)) errors.push("product invalid")
  if (typeof m.channel !== "string" || !CHANNELS.has(m.channel)) errors.push("channel invalid")
  if (typeof m.version !== "string" || !m.version) errors.push("version required")
  if (typeof m.publishedAt !== "string" || !m.publishedAt) errors.push("publishedAt required")
  if (!Array.isArray(m.artifacts) || m.artifacts.length === 0) errors.push("artifacts required")
  const artifacts = Array.isArray(m.artifacts) ? m.artifacts : []
  artifacts.forEach((a, i) => {
    const p = `artifacts[${i}]`
    if (!isObj(a)) { errors.push(`${p} must be object`); return }
    const r = a as Record<string, unknown>
    for (const k of ["id", "url", "sha256"] as const) if (typeof r[k] !== "string" || !r[k]) errors.push(`${p}.${k} required`)
    if (typeof r.kind !== "string" || !KINDS.has(r.kind)) errors.push(`${p}.kind invalid`)
    if (typeof r.os !== "string" || !OSES.has(r.os)) errors.push(`${p}.os invalid`)
    if (typeof r.arch !== "string" || !ARCHES.has(r.arch)) errors.push(`${p}.arch invalid`)
    if (typeof r.size !== "number" || !Number.isInteger(r.size) || r.size < 0) errors.push(`${p}.size invalid`)
    if (typeof r.sha256 === "string" && !/^[a-fA-F0-9]{64}$/.test(r.sha256)) errors.push(`${p}.sha256 must be 64 hex chars`)
    if (r.format !== undefined && (typeof r.format !== "string" || !FORMATS.has(r.format))) errors.push(`${p}.format invalid`)
  })
  return { ok: errors.length === 0, errors, manifest: errors.length === 0 ? (input as ReleaseManifest) : undefined }
}

export function validateReleaseManifestFile(file: string) {
  const raw = JSON.parse(readFileSync(file, "utf8")) as unknown
  return validateReleaseManifest(raw)
}

export async function fetchReleaseManifest(url: string, timeoutMs = 10000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } })
  if (!res.ok) throw new Error(`manifest fetch failed: HTTP ${res.status}`)
  const raw = (await res.json()) as unknown
  return validateReleaseManifest(raw)
}

export function selectCompatibleArtifact(manifest: ReleaseManifest, os: ReleaseArtifact["os"], arch: ReleaseArtifact["arch"]) {
  return manifest.artifacts.find((a) => a.os === os && a.arch === arch) ?? null
}

function parseVersion(v: string) {
  const m = v.trim().replace(/^v/, "").match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/)
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3])] as const
}

export function compareVersions(a: string, b: string) {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return null
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1
    if (pa[i] < pb[i]) return -1
  }
  return 0
}

export function checkUpdateFromManifest(input: {
  manifest: ReleaseManifest
  currentVersion: string
  os: ReleaseArtifact["os"]
  arch: ReleaseArtifact["arch"]
}) {
  const artifact = selectCompatibleArtifact(input.manifest, input.os, input.arch)
  const cmp = compareVersions(input.manifest.version, input.currentVersion)
  return {
    ok: !!artifact && cmp !== null,
    currentVersion: input.currentVersion,
    manifestVersion: input.manifest.version,
    channel: input.manifest.channel,
    compatible: !!artifact,
    artifact,
    comparison: cmp,
    updateAvailable: cmp === 1 && !!artifact,
  }
}
