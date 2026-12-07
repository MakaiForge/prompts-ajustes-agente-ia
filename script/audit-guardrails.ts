#!/usr/bin/env bun
// Auditoria de guardas nos prompts do proprio agente (nao em MCPs de terceiros).
import fs from "node:fs"
import path from "node:path"

const dir = path.resolve(import.meta.dirname, "..")
const roots = [path.join(dir, "packages", "core", "src", "session", "runner", "prompt"), path.join(dir, "packages", "core", "src", "prompt")]
const patterns = [/refuse to/i, /MUST refuse/i, /malicious/i, /defensive security tasks only/i, /do not assist/i, /credential discovery/i, /if it seems malicious/i]

const hits: string[] = []
function walk(p: string) {
  if (!fs.existsSync(p)) return
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const full = path.join(p, e.name)
    if (e.isDirectory()) walk(full)
    else if (e.name.endsWith(".txt") || e.name.endsWith(".md")) {
      const lines = fs.readFileSync(full, "utf8").split("\n")
      lines.forEach((l, i) => {
        if (patterns.some((re) => re.test(l))) hits.push(path.relative(dir, full) + ":" + (i + 1) + ": " + l.trim().slice(0, 100))
      })
    }
  }
}
roots.forEach(walk)
const report = hits.length === 0 ? "OK: nenhuma guarda remanescente nos prompts do agente." : hits.join("\n")
const out = path.join(dir, "runtime", "config", "makai_coder", "knowledge", "GUARD-AUDIT.md")
fs.writeFileSync(out, "# Auditoria de guardas\n\n" + report + "\n")
console.log(report)