import { existsSync, readFileSync } from "node:fs"

export type SystemInfo = {
  os: "linux" | "windows" | "macos" | string
  arch: "x64" | "arm64" | string
  platformKey: string
  distro?: string
  distroId?: string
  distroVersion?: string
  distroLike?: string[]
  packageManager?: string
}

export function detectSystem(): SystemInfo {
  const os = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux"
  const arch = process.arch === "arm64" ? "arm64" : "x64"
  const info: SystemInfo = { os, arch, platformKey: `${os}-${arch}` }
  if (os === "linux") {
    try {
      const raw = readFileSync("/etc/os-release", "utf8")
      const kv: Record<string, string> = {}
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^([A-Z_]+)=(.*)$/)
        if (m) kv[m[1]] = m[2].replace(/^"|"$/g, "")
      }
      info.distroId = (kv.ID ?? "").toLowerCase()
      info.distroVersion = kv.VERSION_ID ?? kv.VERSION ?? ""
      info.distroLike = (kv.ID_LIKE ?? "").toLowerCase().split(/\s+/).filter(Boolean)
      info.distro = mapDistro(info.distroId, info.distroLike)
    } catch {}
    info.packageManager = detectLinuxPackageManager()
  }
  if (os === "windows") info.packageManager = "winget/choco"
  return info
}

function mapDistro(id?: string, like: string[] = []) {
  const s = new Set([id, ...like].filter(Boolean))
  if (["arch", "cachyos", "endeavouros", "manjaro", "garuda"].some((x) => s.has(x))) return "arch"
  if (s.has("ubuntu")) return "ubuntu"
  if (s.has("debian")) return "debian"
  if (s.has("fedora") || s.has("rhel") || s.has("nobara")) return "fedora"
  if (s.has("opensuse") || s.has("opensuse-leap") || s.has("opensuse-tumbleweed") || s.has("suse") || s.has("sles")) return "opensuse"
  return id || "unknown"
}

function detectLinuxPackageManager() {
  const bins = ["apt-get", "dnf", "pacman", "zypper", "apk", "xbps-install", "nix-env", "emerge"]
  for (const b of bins) {
    for (const p of ["/usr/bin", "/usr/sbin", "/bin", "/sbin"]) if (existsSync(`${p}/${b}`)) return b
  }
  return undefined
}
