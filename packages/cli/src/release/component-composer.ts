import { createHash } from "node:crypto"
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { discoverMcpServers } from "../mcp-registry"
import { loadExternalManifest, resolveManifestPath } from "../external-deps/manifest"
import { loadReleaseTarget } from "./manifest"

export type ComponentDef = {
  id: string
  name: string
  version: string
  category: "core" | "mcp" | "agent" | "knowledge" | "script" | "config" | "external-dep" | "runtime" | "tool" | "audio" | "python"
  platform: string
  arch: string
  required: boolean
  sourcePaths: string[] // relative to stagingRoot
  targetPath: string // relative inside package/staging
  files: Array<{ path: string; sha256: string; size: number }>
  dependencies: string[]
  install: { strategy: string; commands?: string[]; requiresPrivilege?: boolean; notes?: string }
  verify: { type: "file" | "command"; values: string[] }
  permissions: { requiresSudo?: boolean; requiresAdmin?: boolean; reason?: string }
  startup?: { command?: string; cwd?: string }
  update: { strategy: "replace" | "merge" | "skip-user-config" | "external-manifest" }
  recovery: { strategy: "reinstall" | "repair" | "restore-backup" }
  status: "available" | "missing" | "partial"
  missing: string[]
}

function sha256(buf: Buffer) { return createHash("sha256").update(buf).digest("hex") }
function walk(dir: string, base = dir): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue
    const p = path.join(dir, e.name)
    const rel = path.relative(base, p).replace(/\\/g, "/")
    if (e.isDirectory()) out.push(...walk(p, base))
    else if (e.isFile()) out.push(rel)
  }
  return out
}
function safeCopyFile(src: string, dest: string) {
  mkdirSync(path.dirname(dest), { recursive: true })
  writeFileSync(dest, readFileSync(src))
}
function collectFiles(stagingRoot: string, sourcePaths: string[], targetPath: string) {
  const files: ComponentDef["files"] = []
  const missing: string[] = []
  const resolved: Array<{ src: string; rel: string; dest: string }> = []
  for (const sp of sourcePaths) {
    const abs = path.isAbsolute(sp) ? sp : path.join(stagingRoot, sp)
    if (!existsSync(abs)) { missing.push(sp); continue }
    const st = statSync(abs)
    if (st.isDirectory()) {
      for (const rel of walk(abs, abs)) {
        const src = path.join(abs, rel)
        const destRel = path.join(targetPath, path.basename(sp), rel).replace(/\\/g, "/")
        try {
          const buf = readFileSync(src)
          files.push({ path: destRel, sha256: sha256(buf), size: buf.length })
          resolved.push({ src, rel: destRel, dest: destRel })
        } catch { missing.push(`${sp}/${rel}`) }
      }
    } else if (st.isFile()) {
      const buf = readFileSync(abs)
      const destRel = path.join(targetPath, path.basename(sp)).replace(/\\/g, "/")
      files.push({ path: destRel, sha256: sha256(buf), size: buf.length })
      resolved.push({ src: abs, rel: destRel, dest: destRel })
    }
  }
  return { files, missing, resolved }
}

export function composePlatformComponents(opts: {
  repoRoot: string
  assetsRoot?: string
  targetPath: string
  version: string
}) {
  const target = loadReleaseTarget(opts.targetPath)
  const repoRoot = opts.repoRoot
  const assetsRoot = opts.assetsRoot ?? path.join(repoRoot, "packages/cli/assets")
  const platform = `${target.os}-${target.arch}`
  const components: ComponentDef[] = []

  const add = (def: Omit<ComponentDef, "files" | "missing" | "status"> & { sourcePaths: string[] }) => {
    const { files, missing, resolved } = collectFiles(repoRoot, def.sourcePaths, def.targetPath)
    const status: ComponentDef["status"] = missing.length === 0 ? "available" : files.length > 0 ? "partial" : "missing"
    components.push({ ...def, files, missing, status })
    return { files, missing, resolved }
  }

  // Core CLI/runtime
  add({
    id: "makai-cli",
    name: "Makai CLI",
    version: opts.version,
    category: "core",
    platform, arch: target.arch,
    required: true,
    sourcePaths: [target.os === "windows" ? "dist/cli-windows-x64" : "dist/cli-linux-x64"],
    targetPath: "core/cli",
    dependencies: [],
    install: { strategy: "extract", requiresPrivilege: false },
    verify: { type: "file", values: [target.os === "windows" ? "bin/makai.exe" : "bin/makai"] },
    permissions: { requiresSudo: false, requiresAdmin: target.os === "windows" },
    startup: { command: target.os === "windows" ? ".\\bin\\makai.exe" : "./bin/makai" },
    update: { strategy: "replace" },
    recovery: { strategy: "reinstall" },
  })

  // MCPs (Categoria A) - real dirs discovered
  const mcpRoot = path.join(assetsRoot, "mcps")
  if (existsSync(mcpRoot)) {
    const discovered = discoverMcpServers({ dataHome: "/tmp/makai-compose", assetsRoot })
    for (const s of discovered.servers) {
      const dir = s.sourceDir ?? path.join(mcpRoot, s.id)
      const exists = existsSync(dir)
      const { files, missing } = collectFiles(repoRoot, exists ? [path.relative(repoRoot, dir)] : [], "components/mcps")
      components.push({
        id: `mcp-${s.id}`,
        name: `MCP ${s.id}`,
        version: opts.version,
        category: "mcp",
        platform, arch: target.arch,
        required: false,
        sourcePaths: exists ? [path.relative(repoRoot, dir)] : [],
        targetPath: "components/mcps",
        files,
        dependencies: s.id === "gdb" || s.id === "linux" || s.id === "ghidra" ? ["python-mcp-runtime"] : [],
        install: { strategy: "sync-dir", requiresPrivilege: false, notes: "payload próprio Makai (Categoria A)" },
        verify: { type: "file", values: exists ? [path.join("components/mcps", s.id)] : [] },
        permissions: { requiresSudo: false },
        startup: { command: Array.isArray(s.command) ? s.command.join(" ") : undefined },
        update: { strategy: "replace" },
        recovery: { strategy: "reinstall" },
        status: !exists ? "missing" : missing.length ? "partial" : "available",
        missing,
      })
    }
  }

  // Agents/knowledge/scripts/defaults (Categoria A)
  const packs: Array<{ id: string; name: string; cat: ComponentDef["category"]; srcs: string[]; req: boolean; target: string }> = [
    { id: "agents", name: "Agents/Unrestricted", cat: "agent", srcs: ["packages/cli/assets/unrestricted", "packages/cli/assets/agents"], req: true, target: "components/agents" },
    { id: "knowledge", name: "Knowledge/Skills/Commands", cat: "knowledge", srcs: ["packages/cli/assets/knowledge", "packages/cli/assets/opencode-defaults/skills", "packages/cli/assets/opencode-defaults/commands"], req: true, target: "components/knowledge" },
    { id: "config-defaults", name: "Config defaults/templates", cat: "config", srcs: ["packages/cli/assets/opencode-defaults", "packages/cli/assets/manifest.json", "packages/cli/assets/mcp", "packages/cli/assets/inventory.json"], req: true, target: "components/config" },
    { id: "scripts", name: "Scripts/Bootstrap helpers", cat: "script", srcs: ["packages/cli/assets/scripts", "packages/cli/assets/mcp-bin"], req: true, target: "components/scripts" },
  ]
  for (const p of packs) {
    add({
      id: p.id, name: p.name, version: opts.version, category: p.cat, platform, arch: target.arch,
      required: p.req, sourcePaths: p.srcs.filter((s) => existsSync(path.join(repoRoot, s))), targetPath: p.target,
      dependencies: [], install: { strategy: "sync-dir", requiresPrivilege: false },
      verify: { type: "file", values: p.srcs.filter((s) => existsSync(path.join(repoRoot, s))).map((s) => path.join(p.target, path.basename(s))) },
      permissions: { requiresSudo: false }, update: { strategy: "merge" }, recovery: { strategy: "reinstall" },
    })
  }

  // External deps (Categoria B) - manifests only, no heavy payload copied
  const extManifestPath = resolveManifestPath(assetsRoot, platform)
  if (extManifestPath) {
    const m = loadExternalManifest(extManifestPath)
    for (const dep of m.dependencies) {
      components.push({
        id: `ext-${dep.id}`,
        name: dep.name,
        version: dep.version,
        category: dep.category === "audio" ? "audio" : dep.category === "python" ? "python" : dep.category === "runtime" ? "runtime" : "external-dep",
        platform, arch: target.arch,
        required: dep.required,
        sourcePaths: [],
        targetPath: `external-deps/${dep.id}`,
        files: [],
        dependencies: dep.dependsOn ?? [],
        install: { strategy: dep.install?.strategy ?? "manifest", commands: undefined, requiresPrivilege: dep.install?.strategy === "system-package", notes: dep.notes },
        verify: dep.verify ?? { type: "file", values: [] },
        permissions: { requiresSudo: dep.install?.strategy === "system-package", requiresAdmin: target.os === "windows" && dep.install?.strategy === "system-package", reason: dep.install?.strategy === "system-package" ? "instalação de pacote do sistema" : undefined },
        startup: undefined,
        update: { strategy: "external-manifest" },
        recovery: { strategy: "repair" },
        status: "missing", // external payload not bundled; resolved by external-deps manager
        missing: ["payload externo gerenciado por manifesto (Categoria B)"],
      })
    }
  }

  const summary = {
    target: target.id,
    platform,
    total: components.length,
    available: components.filter((c) => c.status === "available").length,
    partial: components.filter((c) => c.status === "partial").length,
    missing: components.filter((c) => c.status === "missing").length,
    requiredMissing: components.filter((c) => c.required && c.status !== "available").map((c) => c.id),
  }

  return { target, platform, version: opts.version, components, summary }
}

export function writeComponentManifest(result: ReturnType<typeof composePlatformComponents>, outFile: string) {
  mkdirSync(path.dirname(outFile), { recursive: true })
  writeFileSync(outFile, JSON.stringify({
    schemaVersion: 1,
    kind: "makai-component-manifest",
    generatedAt: new Date().toISOString(),
    target: result.target.id,
    platform: result.platform,
    version: result.version,
    summary: result.summary,
    components: result.components,
  }, null, 2) + "\n")
  return outFile
}

export function materializeComponentStaging(result: ReturnType<typeof composePlatformComponents>, repoRoot: string, stagingDir: string) {
  mkdirSync(stagingDir, { recursive: true })
  for (const comp of result.components) {
    if (comp.files.length === 0) continue
    for (const srcPath of comp.sourcePaths) {
      const abs = path.isAbsolute(srcPath) ? srcPath : path.join(repoRoot, srcPath)
      if (!existsSync(abs)) continue
      const dest = path.join(stagingDir, comp.targetPath, path.basename(srcPath))
      const st = statSync(abs)
      if (st.isDirectory()) cpSync(abs, dest, { recursive: true })
      else safeCopyFile(abs, dest)
    }
  }
  writeComponentManifest(result, path.join(stagingDir, "manifests", `${result.target.id}.component-manifest.json`))
  return stagingDir
}
