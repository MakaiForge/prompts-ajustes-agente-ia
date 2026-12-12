#!/usr/bin/env bun
// Pre-distribuicao: verifica o que vai ser entregue antes de empacotar.
// Nao altera nada; sai com codigo 1 se algo critico estiver quebrado/desatualizado.
//
//   bun script/preflight.ts              # checagem local (manifesto, tools, ffmpeg pinado)
//   bun script/preflight.ts --network    # tambem checa upstream OpenCode e opencode2api
//
// Regras: o 2API e critico (sem ele nao ha Makai). O ffmpeg NAO pode usar tag "latest".
import fs from "node:fs"
import path from "node:path"

const dir = path.resolve(import.meta.dirname, "..")
const network = process.argv.includes("--network")
const problems: string[] = []
const notes: string[] = []

const read = (rel: string) => fs.readFileSync(path.join(dir, rel), "utf8")
const exists = (rel: string) => fs.existsSync(path.join(dir, rel))

// 1) Manifesto: JSON valido e sem URL "latest" (pinagem obrigatoria para reproducibilidade).
const manifestPath = "packages/cli/assets/manifest.json"
let manifest: any
try { manifest = JSON.parse(read(manifestPath)) } catch (e) { problems.push("manifest.json invalido: " + e) }
if (manifest) {
  const urls: string[] = []
  const walk = (v: any) => { if (typeof v === "string" && /^https?:/.test(v)) urls.push(v); else if (v && typeof v === "object") Object.values(v).forEach(walk) }
  walk(manifest.components ?? {})
  for (const u of urls) if (/\/latest\//.test(u)) problems.push("URL usa tag 'latest' (nao reproduzivel): " + u)
  const ff = manifest.components?.ffmpeg
  if (ff && ff.sha256) {
    for (const k of Object.keys(ff.url ?? {})) if (!ff.sha256?.[k]) problems.push("ffmpeg sem sha256 pinado para " + k)
  }
  for (const [id, c] of Object.entries<any>(manifest.components ?? {})) {
    for (const rel of [...(c.files ?? []), ...(c.dirs ?? [])]) {
      const p = rel.replace(/^(opencode-defaults|unrestricted|scripts)\//, "")
      const bases = ["packages/cli/assets/" + rel, "packages/cli/assets/opencode-defaults/" + p, "packages/cli/assets/unrestricted/" + p, "packages/cli/assets/" + p]
      if (!bases.some((b) => exists(b))) problems.push(`componente ${id}: assets ausente ${rel}`)
    }
  }
  notes.push("manifest version " + manifest.version)
}

// 2) Skills entregues (opencode-defaults/skills) e knowledge (unrestricted/knowledge) existem no runtime offline.
for (const rel of ["packages/cli/assets/opencode-defaults/skills", "packages/cli/assets/unrestricted/knowledge"]) {
  if (!exists(rel)) problems.push("diretorio de entrega ausente: " + rel)
}

// 2b) Config default: `todowrite` precisa estar habilitado (experimental.todo). Sem ele o agente
//     chama uma tool inexistente e a sessao exibe "Todo update failed" (ver docs/BUGS-TODOWRITE-2026-12-12.md).
{
  const cfg = read("packages/cli/assets/opencode-defaults/opencode.jsonc")
  const block = cfg.match(/"experimental"\s*:\s*\{([\s\S]*?)\}/)?.[1] ?? ""
  if (!/"todo"\s*:\s*true/.test(block))
    problems.push(
      "opencode-defaults sem experimental.todo=true: todowrite fica indisponivel e o chat mostra 'Todo update failed'",
    )
  else notes.push("default config: experimental.todo=true")
}

// 3) Tools nativas: todo arquivo *.ts (sem test) em tool/plugin tem Plugin registrado em internal.ts.
const toolsDir = "packages/core/src/tool/plugin"
const internal = read("packages/core/src/plugin/internal.ts")
const toolFiles = fs.readdirSync(path.join(dir, toolsDir)).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith(".d.ts"))
const pascal = (t: string) => t.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("")
let registered = 0
for (const f of toolFiles) {
  const id = f.replace(/\.ts$/, "")
  if (/^(gltf|vrm-schema)$/.test(id)) continue // helpers, nao tools
  const src = read(toolsDir + "/" + f)
  if (!/export const Plugin/.test(src)) continue
  registered++
  // Registro = o modulo e importado no internal.ts (o nome do Plugin pode ser composto: mcp-router -> McpStatusTool...).
  if (!new RegExp("tool/plugin/" + id + "\\.js").test(internal)) problems.push("tool sem registro em internal.ts: " + id)
}
notes.push("tools nativas registradas: " + registered)

// 4) opencode2api: o binario critico precisa estar presente no pacote por plataforma usada no build.
const o2a = manifest?.components?.opencode2api
if (o2a) {
  for (const [plat, rel] of Object.entries<string>(o2a.platforms ?? {})) {
    if (!exists("packages/cli/assets/" + rel)) notes.push("opencode2api ausente para " + plat + " (o build so empacota a plataforma do alvo)")
  }
  if (!Object.keys(o2a.platforms ?? {}).length) problems.push("opencode2api sem plataformas no manifesto (critico)")
}

// 5) Rede (opcional): upstream e injetores.
if (network) {
  const gh = async (repo: string) => {
    try { const r = await fetch("https://api.github.com/repos/" + repo + "/releases/latest", { headers: { "User-Agent": "makai-preflight" } }); return r.ok ? (await r.json()).tag_name : null } catch { return null }
  }
  const pkg = JSON.parse(read("package.json"))
  const upstream = await gh("anomalyco/opencode")
  notes.push("Makai " + pkg.version + " vs OpenCode upstream " + (upstream ?? "?"))
  if (upstream && upstream.replace(/^v/, "") !== pkg.version) notes.push("ATENCAO: upstream " + upstream + " difere da base do fork " + pkg.version + " - revisar compatibilidade")
}

// 6) Guard de compaction (critico): outro bot ja removeu integracao; build/test/gate dependem disso.
{
  const r = Bun.spawnSync([process.execPath, "packages/core/script/compaction-guard.ts"], { cwd: dir, stdout: "pipe", stderr: "pipe" })
  const out = (new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr)).trim().split(/\r?\n/).slice(-6).join(" | ")
  if (r.exitCode === 0) notes.push("compaction guard: OK")
  else problems.push("compaction guard falhou (nao remover integracao de compaction): " + (out || "exit " + r.exitCode))
}

// Relatorio
const lines = ["# Preflight de distribuicao", "", "## Notas"]
for (const n of notes) lines.push("- " + n)
lines.push("", problems.length ? "## PROBLEMAS" : "## OK (sem problemas criticos)")
for (const p of problems) lines.push("- " + p)
lines.push("")
const report = lines.join("\n")
console.log(report)
const outDir = path.join(dir, "docs", "agents")
if (fs.existsSync(outDir)) fs.writeFileSync(path.join(outDir, "PREFLIGHT.md"), report + "\n")
process.exit(problems.length ? 1 : 0)
