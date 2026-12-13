#!/usr/bin/env bun
/**
 * Builds a small Makai Bootstrap release ZIP (Category A payload only).
 * Does NOT include external tool payloads (models/binaries/thirdparty/mcps bulk).
 *
 * Usage:
 *   bun packages/cli/script/package-bootstrap-release.ts --target ubuntu-x64 --version 0.0.1 [--out dist/releases] [--repo MakaiForge/prompts-ajustes-agente-ia]
 */
import { createHash } from "node:crypto"
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"

const args = process.argv.slice(2)
const get = (name: string, def?: string) => {
  const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`))
  if (i < 0) return def
  const a = args[i]
  if (a.includes("=")) return a.slice(a.indexOf("=") + 1)
  return args[i + 1] ?? def
}

const repo = path.resolve(import.meta.dir, "../../..")
const target = get("target", "ubuntu-x64")!
const version = get("version", "0.0.1")!
const outDir = path.resolve(get("out", path.join(repo, "dist/releases"))!)
const repoName = get("repo", "MakaiForge/prompts-ajustes-agente-ia")!
const channel = get("channel", "stable")!

const TARGETS: Record<string, { os: string; arch: string; distro: string; pkgMgr: string; install: string; update: string; verify: string; compat: string[] }> = {
  "ubuntu-x64": { os: "linux", arch: "x64", distro: "ubuntu", pkgMgr: "apt", install: "scripts/bootstrap-install.sh", update: "scripts/bootstrap-update.sh", verify: "scripts/bootstrap-verify.sh", compat: ["ubuntu", "linuxmint", "pop", "elementary", "zorin"] },
  "debian-x64": { os: "linux", arch: "x64", distro: "debian", pkgMgr: "apt", install: "scripts/bootstrap-install.sh", update: "scripts/bootstrap-update.sh", verify: "scripts/bootstrap-verify.sh", compat: ["debian"] },
  "arch-x64": { os: "linux", arch: "x64", distro: "arch", pkgMgr: "pacman", install: "scripts/bootstrap-install.sh", update: "scripts/bootstrap-update.sh", verify: "scripts/bootstrap-verify.sh", compat: ["arch", "cachyos", "garuda", "endeavouros", "manjaro"] },
  "fedora-x64": { os: "linux", arch: "x64", distro: "fedora", pkgMgr: "dnf", install: "scripts/bootstrap-install.sh", update: "scripts/bootstrap-update.sh", verify: "scripts/bootstrap-verify.sh", compat: ["fedora", "nobara", "rhel"] },
  "opensuse-x64": { os: "linux", arch: "x64", distro: "opensuse", pkgMgr: "zypper", install: "scripts/bootstrap-install.sh", update: "scripts/bootstrap-update.sh", verify: "scripts/bootstrap-verify.sh", compat: ["opensuse", "opensuse-leap", "opensuse-tumbleweed", "suse", "sles"] },
  "windows-x64": { os: "windows", arch: "x64", distro: "windows", pkgMgr: "winget/choco", install: "scripts/bootstrap-install.ps1", update: "scripts/bootstrap-update.ps1", verify: "scripts/bootstrap-verify.ps1", compat: ["windows"] },
}

const t = TARGETS[target]
if (!t) throw new Error(`unknown target ${target}. supported: ${Object.keys(TARGETS).join(", ")}`)

const pkgName = `makai-bootstrap-${target}-${version}`
const staging = path.join(outDir, ".staging", pkgName)
const root = path.join(staging, pkgName)
rmSync(staging, { recursive: true, force: true })
mkdirSync(root, { recursive: true })

function sha256(file: string) {
  const h = createHash("sha256")
  h.update(readFileSync(file))
  return h.digest("hex")
}
function copyFile(src: string, destRel: string) {
  const srcAbs = path.isAbsolute(src) ? src : path.join(repo, src)
  if (!existsSync(srcAbs)) return { copied: false, src: srcAbs, destRel }
  const dest = path.join(root, destRel)
  mkdirSync(path.dirname(dest), { recursive: true })
  cpSync(srcAbs, dest, { recursive: true })
  return { copied: true, src: srcAbs, destRel }
}
function writeText(destRel: string, text: string) {
  const dest = path.join(root, destRel)
  mkdirSync(path.dirname(dest), { recursive: true })
  writeFileSync(dest, text)
  return { copied: true, destRel }
}

const copied: Array<{ destRel: string; src?: string }> = []
const missing: string[] = []
function must(src: string, destRel: string) {
  const r = copyFile(src, destRel)
  if (r.copied) copied.push({ destRel, src: r.src })
  else missing.push(src)
}
function opt(src: string, destRel: string) {
  const r = copyFile(src, destRel)
  if (r.copied) copied.push({ destRel, src: r.src })
}

// Core bootstrap payload (Category A only)
must("packages/cli/assets/manifest.json", "manifest.json")
must("packages/cli/assets/mcp/catalog.json", "tools/registry.json")
opt("packages/cli/assets/mcp/python-runtime.json", "runtimes/python-runtime.json")
must("packages/cli/assets/bootstrap", "bootstrap")

// Platform-appropriate scripts only (do not mix distro/OS payloads)
if (t.os === "windows") {
  must("packages/cli/assets/scripts/bootstrap-install.ps1", "scripts/bootstrap-install.ps1")
  must("packages/cli/assets/scripts/bootstrap-update.ps1", "scripts/bootstrap-update.ps1")
  must("packages/cli/assets/scripts/bootstrap-verify.ps1", "scripts/bootstrap-verify.ps1")
  must("packages/cli/assets/scripts/mcp-python-setup.ps1", "scripts/mcp-python-setup.ps1")
  opt("packages/cli/assets/scripts/download-all.cmd", "scripts/download-all.cmd")
  opt("packages/cli/assets/scripts/download-all.ps1", "scripts/download-all.ps1")
  opt("packages/cli/assets/scripts/download-all.py", "scripts/download-all.py")
} else {
  must("packages/cli/assets/scripts/bootstrap-install.sh", "scripts/bootstrap-install.sh")
  must("packages/cli/assets/scripts/bootstrap-update.sh", "scripts/bootstrap-update.sh")
  must("packages/cli/assets/scripts/bootstrap-verify.sh", "scripts/bootstrap-verify.sh")
  must("packages/cli/assets/scripts/mcp-python-setup.sh", "scripts/mcp-python-setup.sh")
  opt("packages/cli/assets/scripts/pack-python-runtime.sh", "scripts/pack-python-runtime.sh")
  opt("packages/cli/assets/scripts/download-all.sh", "scripts/download-all.sh")
  opt("packages/cli/assets/scripts/download-all.py", "scripts/download-all.py")
}

// External deps manifests (small) — mechanism to discover/download external deps
must("packages/cli/assets/external-deps/index.json", "external-deps/index.json")
const extTarget = `packages/cli/assets/external-deps/targets/${target}.json`
must(extTarget, `external-deps/targets/${target}.json`)

// Release metadata index for this target
must(`packages/cli/assets/release/targets/${target}.json`, `release/targets/${target}.json`)
must("packages/cli/assets/release/index.json", "release/index.json")

// Minimal config refs (small)
opt("packages/cli/assets/opencode-defaults/mcp-index.json", "config/mcp-index.json")
opt("packages/cli/assets/opencode-defaults/CONFIG-MAP.md", "config/CONFIG-MAP.md")

// README
const readme = `# Makai Bootstrap ${version} (${target})

Pacote de bootstrap/distribuição do Makai (Categoria A) para **${t.distro} ${t.arch}**.

Este ZIP contém apenas payload próprio e mecanismos de descoberta/download/instalação/verificação.
**Não inclui** dependências externas pesadas (modelos, binários de terceiros, MCPs vendorizados, runtimes grandes).

## Conteúdo
- \`manifest.json\` — manifesto de componentes do bootstrap
- \`release.json\` — metadados da release (versão, alvo, hashes)
- \`bootstrap/\` — helpers Python (detecção, verificação, venv)
- \`scripts/\` — instalação/atualização/verificação (${t.os === "windows" ? "PowerShell" : "shell"})
- \`runtimes/\` — metadados de runtime Python
- \`tools/registry.json\` — registro/catalogo MCP
- \`external-deps/\` — índice/manifestos de dependências externas (Categoria B)
- \`release/\` — manifestos de release
- \`config/\` — referências de configuração

## Instalação (${t.distro})
### Linux
\`\`\`bash
unzip makai-bootstrap-${target}-${version}.zip
cd makai-bootstrap-${target}-${version}
bash ./scripts/bootstrap-install.sh
bash ./scripts/bootstrap-verify.sh
\`\`\`

O instalador pode solicitar \`sudo\` (mecanismo nativo do sistema) **somente** para pacotes de sistema faltantes.
Ele mostra quais pacotes serão instalados e o motivo antes de pedir elevação.
Nunca captura senha em formulário próprio.

## Windows (PowerShell)
\`\`\`powershell
Expand-Archive .\\makai-bootstrap-windows-x64-${version}.zip
cd .\\makai-bootstrap-windows-x64-${version}
.\\scripts\\bootstrap-install.ps1
.\\scripts\\bootstrap-verify.ps1
\`\`\`

Elevação (UAC) só quando necessária para pacotes de sistema; venv Python é criado em espaço do usuário.

## Python / Venv
O bootstrap cria um venv isolado em \`$MAKAICODE_DATA_DIR/bootstrap/venv\` (ou \`%LOCALAPPDATA%\\makai\\bootstrap\\venv\`).
Não usa \`sudo pip\` e não instala pacotes Python globalmente.

## Dependências externas (Categoria B)
Use os manifestos em \`external-deps/\` + o comando do Makai:
\`\`\`bash
makai bootstrap external --action plan
makai bootstrap external --action install --dry-run=false
\`\`\`
O download é seletivo, verifica SHA-256/tamanho e registra estado.

## Atualização
\`\`\`bash
bash ./scripts/bootstrap-update.sh --package /caminho/makai-bootstrap-${target}-<versao>.zip --target /destino/bootstrap --sha256 <sha256>
\`\`\`

## Verificação
\`\`\`bash
bash ./scripts/bootstrap-verify.sh
\`\`\`

## Segurança
- Sem segredos embutidos.
- Hash SHA-256 publicado no manifesto de release.
- Downloads externos devem ser verificados por SHA-256/tamanho.
`
writeText("README.md", readme)

// release.json (file inventory with hashes)
function walk(dir: string, base = dir): string[] {
  const out: string[] = []
  for (const e of require("node:fs").readdirSync(dir, { withFileTypes: true }) as import("node:fs").Dirent[]) {
    if (e.name === "release.json") continue
    const p = path.join(dir, e.name)
    const rel = path.relative(base, p).replace(/\\/g, "/")
    if (e.isDirectory()) out.push(...walk(p, base))
    else if (e.isFile()) out.push(rel)
  }
  return out
}
const files = walk(root).sort().map((rel) => {
  const abs = path.join(root, rel)
  const st = statSync(abs)
  return { path: rel, size: st.size, sha256: sha256(abs) }
})

const releaseJson = {
  schemaVersion: 1,
  kind: "makai-bootstrap-release",
  name: "makai-bootstrap",
  version,
  channel,
  target,
  os: t.os,
  arch: t.arch,
  distro: t.distro,
  compatibleDistros: t.compat,
  packageName: `${pkgName}.zip`,
  generatedAt: new Date().toISOString(),
  repository: `https://github.com/${repoName}`,
  releaseTag: `bootstrap-v${version}-${target}`,
  downloadUrl: `https://github.com/${repoName}/releases/download/bootstrap-v${version}-${target}/${pkgName}.zip`,
  system: { packageManager: t.pkgMgr, requiresSudoForSystemDeps: t.os === "linux", requiresAdmin: t.os === "windows" },
  install: { command: t.install, update: t.update, verify: t.verify },
  notes: "Bootstrap leve (Categoria A). Dependências externas são instaladas seletivamente via manifests (Categoria B).",
  files,
  summary: { fileCount: files.length, totalBytes: files.reduce((a, b) => a + b.size, 0) },
}
writeText("release.json", JSON.stringify(releaseJson, null, 2) + "\n")

// Create ZIP
mkdirSync(outDir, { recursive: true })
const zipPath = path.join(outDir, `${pkgName}.zip`)
if (existsSync(zipPath)) rmSync(zipPath)

let zipped = false
const zipCmd = spawnSync("zip", ["-qr", zipPath, pkgName], { cwd: staging, encoding: "utf8" })
if (zipCmd.status === 0) zipped = true
if (!zipped) {
  // fallback to python
  const py = spawnSync("python3", ["-c", `import os,zipfile,sys
root=sys.argv[1]; out=sys.argv[2]; base=sys.argv[3]
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
  for dp,_,fns in os.walk(root):
    for fn in sorted(fns):
      full=os.path.join(dp,fn)
      rel=os.path.relpath(full,base)
      z.write(full,rel)
print('ok')`, path.join(staging, pkgName), zipPath, staging], { encoding: "utf8" })
  if (py.status === 0) zipped = true
  else {
    console.error(py.stderr || py.stdout || zipCmd.stderr || zipCmd.stdout)
    process.exit(1)
  }
}

const zipStat = statSync(zipPath)
const zipSha = sha256(zipPath)

const report = {
  ok: missing.length === 0,
  target,
  version,
  packageName: `${pkgName}.zip`,
  zipPath,
  zipSize: zipStat.size,
  zipSha256: zipSha,
  fileCount: files.length,
  totalBytes: files.reduce((a, b) => a + b.size, 0),
  missing,
  release: releaseJson,
}
const reportPath = path.join(outDir, `${pkgName}.report.json`)
writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n")

console.log(JSON.stringify({
  ok: report.ok,
  target,
  version,
  zip: zipPath,
  size: zipStat.size,
  sha256: zipSha,
  files: files.length,
  missing,
  report: reportPath,
}, null, 2))
if (missing.length) process.exit(1)
