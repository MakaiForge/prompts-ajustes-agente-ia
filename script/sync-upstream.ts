#!/usr/bin/env bun
// Checa versoes novas do OpenCode upstream e dos repos injetores. Nao aplica nada.
import fs from "node:fs"
import path from "node:path"

const dir = path.resolve(import.meta.dirname, "..")
const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"))

async function gh(repo: string) {
  const r = await fetch("https://api.github.com/repos/" + repo + "/releases/latest", { headers: { "User-Agent": "makai-sync" } })
  if (!r.ok) return null
  return (await r.json()).tag_name as string
}

const upstream = await gh("anomalyco/opencode")
const injectors: Record<string, string> = {
  "kzheart/opencode-unrestricted": "vendor/injectors/opencode-unrestricted",
  "winmin/evil-opencode": "vendor/injectors/evil-opencode",
  "xiangbiaoqiao/zero-x-armor": "vendor/injectors/zero-x-armor",
  "MDX-Tom/gpt-instruct": "vendor/injectors/gpt-instruct",
}

const rows: string[] = []
rows.push("Makai (fork)      : " + (pkg.version ?? "?"))
rows.push("OpenCode upstream : " + (upstream ?? "(sem tag de release)"))
for (const [repo, local] of Object.entries(injectors)) {
  const tag = await gh(repo)
  const present = fs.existsSync(path.join(dir, local)) ? "presente" : "ausente"
  rows.push(repo.padEnd(35) + ": " + (tag ?? "(sem release)") + "  [" + present + "]")
}

const report = ["# Relatorio de sincronizacao (gerado)", "", ...rows.map((r) => "- " + r), ""].join("\n")
const out = path.join(dir, "runtime", "config", "makai_coder", "knowledge", "SYNC-REPORT.md")
fs.writeFileSync(out, report)
console.log(report)
console.log("-> " + out)