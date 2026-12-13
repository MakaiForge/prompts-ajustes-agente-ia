import { describe, expect, test } from "bun:test"
import path from "node:path"
import { loadReleaseIndex, loadReleaseTarget, resolveReleaseTargetPath, validateReleaseIndex, validateReleaseTarget } from "../src/release/manifest"
import { selectReleasePackage } from "../src/release/select"
import { planRelease } from "../src/release/manager"

const repo = path.resolve(import.meta.dir, "../../..")
const assetsRoot = path.join(repo, "packages/cli/assets")
const indexPath = path.join(assetsRoot, "release/index.json")

describe("makai release distribution", () => {
  test("index has independent packages per required target", () => {
    const index = loadReleaseIndex(indexPath)
    const v = validateReleaseIndex(index)
    expect(v.ok).toBe(true)
    const ids = index.packages.map((p) => p.id).sort()
    expect(ids).toEqual([
      "makai-arch-x64",
      "makai-debian-x64",
      "makai-fedora-x64",
      "makai-opensuse-x64",
      "makai-ubuntu-x64",
      "makai-windows-x64",
    ].sort())
    // no duplicate platform+distro
    const keys = index.packages.map((p) => `${p.os}|${p.arch}|${p.distro}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  test("selects only matching distro package and never cross-distro", () => {
    const index = loadReleaseIndex(indexPath)
    const cases = [
      { sys: { os: "linux", arch: "x64", distro: "arch", distroId: "arch", distroLike: [] as string[] }, id: "makai-arch-x64" },
      { sys: { os: "linux", arch: "x64", distro: "arch", distroId: "cachyos", distroLike: ["arch"] }, id: "makai-arch-x64" },
      { sys: { os: "linux", arch: "x64", distro: "arch", distroId: "manjaro", distroLike: ["arch"] }, id: "makai-arch-x64" },
      { sys: { os: "linux", arch: "x64", distro: "ubuntu", distroId: "ubuntu", distroLike: ["debian"] }, id: "makai-ubuntu-x64" },
      { sys: { os: "linux", arch: "x64", distro: "debian", distroId: "debian", distroLike: [] as string[] }, id: "makai-debian-x64" },
      { sys: { os: "linux", arch: "x64", distro: "fedora", distroId: "fedora", distroLike: [] as string[] }, id: "makai-fedora-x64" },
      { sys: { os: "linux", arch: "x64", distro: "fedora", distroId: "nobara", distroLike: ["fedora"] }, id: "makai-fedora-x64" },
      { sys: { os: "linux", arch: "x64", distro: "opensuse", distroId: "opensuse-tumbleweed", distroLike: ["opensuse", "suse"] }, id: "makai-opensuse-x64" },
      { sys: { os: "windows", arch: "x64", distro: "windows", distroId: "windows", distroLike: [] as string[] }, id: "makai-windows-x64" },
    ]
    for (const c of cases) {
      const sel = selectReleasePackage(index, c.sys)
      expect(sel?.id).toBe(c.id)
    }

    // explicit non-cross-distro assertions
    expect(selectReleasePackage(index, { os: "linux", arch: "x64", distro: "ubuntu", distroId: "ubuntu", distroLike: ["debian"] })?.id).not.toBe("makai-debian-x64")
    expect(selectReleasePackage(index, { os: "linux", arch: "x64", distro: "debian", distroId: "debian", distroLike: [] })?.id).not.toBe("makai-ubuntu-x64")
    expect(selectReleasePackage(index, { os: "linux", arch: "x64", distro: "debian", distroId: "debian", distroLike: [] })?.id).not.toBe("makai-fedora-x64")
    expect(selectReleasePackage(index, { os: "linux", arch: "x64", distro: "fedora", distroId: "fedora", distroLike: [] })?.id).not.toBe("makai-arch-x64")

    // unknown distro must NOT fallback to unrelated package
    expect(selectReleasePackage(index, { os: "linux", arch: "x64", distro: "gentoo", distroId: "gentoo", distroLike: [] })).toBeUndefined()
    // wrong arch
    expect(selectReleasePackage(index, { os: "linux", arch: "arm64", distro: "arch", distroId: "arch", distroLike: [] })).toBeUndefined()
  })

  test("each target manifest exists and matches index", () => {
    const index = loadReleaseIndex(indexPath)
    for (const pkg of index.packages) {
      const p = resolveReleaseTargetPath(assetsRoot, String(pkg.manifest))
      expect(p).toBeTruthy()
      const target = loadReleaseTarget(p!)
      const tv = validateReleaseTarget(target)
      expect(tv.ok).toBe(true)
      expect(target.id).toBe(pkg.id)
      expect(target.os).toBe(pkg.os)
      expect(target.arch).toBe(pkg.arch)
      // must include own Makai payload, not external deps payload
      const sources = target.includes.map((i) => i.source).join(" ")
      expect(sources).toContain("packages/cli/assets/mcps")
      expect(sources).toContain("packages/cli/assets/mcp")
      expect(sources).toContain("packages/cli/assets/opencode-defaults")
      expect(sources).not.toContain("ffmpeg-master-latest")
    }
  })

  test("planRelease selects local package for current system without network", async () => {
    const plan = await planRelease({ assetsRoot, source: indexPath })
    // on this linux system it should select some linux-x64 package or fail with clear no-match; never cross-os
    if (plan.selected) {
      expect(plan.selected.os).toBe(plan.system.os)
      expect(plan.selected.arch).toBe(plan.system.arch)
      if (plan.system.os === "linux") {
        const aliases = [plan.system.distro, plan.system.distroId, ...(plan.system.distroLike ?? [])].filter(Boolean)
        expect(aliases.length).toBeGreaterThan(0)
      }
    } else {
      expect(plan.errors.join(" ")).toContain("nenhum pacote de release compatível")
    }
    // has warnings about template placeholders (expected pre-release)
    expect(plan.warnings.join(" ").toLowerCase()).toContain("template")
  })
})
