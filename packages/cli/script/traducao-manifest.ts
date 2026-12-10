#!/usr/bin/env bun
// Gera TRADUCAO-MANIFEST.json para o MCP traducao a partir de uma ou mais arvores.
// Uso: bun packages/cli/script/traducao-manifest.ts <manifest-de-saida> <raiz> [<raiz> ...]
// Cada raiz pode ter um prefixo de id: "prefixo=:caminho" (ex.: "750=:/mnt/x/dbs estudo/750/Translate/traducao").
// Raiz sem prefixo mantem os ids atuais (relativos a ela). O caminho de cada entrada e
// resolvido pelo prefixo no MCP (manifest.roots).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"

type Category = "dll" | "pipeline" | "doc" | "data" | "curated" | "work" | "lang"
type Entry = {
  id: string
  category: Category
  name: string
  description: string
  path: string
  kind: string
  tags: string[]
  meta?: Record<string, string | number>
}

const SKIP = new Set(["node_modules", ".git", "__pycache__", ".venv", "venv", ".venv310", "dist", "build"])
const SKIP_BACKUP = /(\.bak|backup|_backups)/i
const TEXT = new Set(["ini", "md", "tsv", "txt", "json", "py", "c", "cpp", "h", "hpp", "js", "ts", "sh", "csv", "xml", "yaml", "yml"])
const DLL = new Set(["dll", "c", "cpp", "h", "hpp", "def", "lib", "asm", "s"])
const PIPELINE = new Set(["py", "sh", "ps1", "bat"])
const CURATED = new Set(["tsv", "csv"])

const cp1252 = new TextDecoder("windows-1252")
let big5: TextDecoder
try {
  big5 = new TextDecoder("big5")
} catch {
  big5 = new TextDecoder("gb18030")
}

const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/

// .ini do GF misturam chave chinesa (Big5) com valor PT (cp1252) na mesma linha.
// Decodifica por campo (split no byte '|'): Big5 so quando o resultado tem
// proporcao CJK de texto chines de verdade; senao cp1252 (texto latino).
export function decodeField(bytes: Uint8Array): string {
  let ascii = true
  for (const b of bytes) if (b > 0x7f) { ascii = false; break }
  if (ascii) return new TextDecoder("utf-8").decode(bytes)
  let utf8: string | undefined
  try {
    utf8 = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {}
  if (utf8 !== undefined && !/[\u0080-\u009f]/.test(utf8)) return utf8
  let chinese: string | undefined
  try {
    chinese = big5.decode(bytes)
  } catch {}
  if (chinese !== undefined) {
    const cjk = [...chinese].filter((c) => CJK.test(c)).length
    if (cjk >= 2 && cjk / Math.max(1, [...chinese].length) >= 0.3) return chinese
  }
  return cp1252.decode(bytes)
}

export function decodeIni(buffer: Buffer): string {
  const lines: string[] = []
  let start = 0
  for (let i = 0; i <= buffer.length; i += 1) {
    if (i < buffer.length && buffer[i] !== 0x0a) continue
    const raw = buffer.subarray(start, i)
    const cr = raw.length > 0 && raw[raw.length - 1] === 0x0d ? raw.subarray(0, raw.length - 1) : raw
    const fields: string[] = []
    let fieldStart = 0
    for (let j = 0; j <= cr.length; j += 1) {
      if (j < cr.length && cr[j] !== 0x7c) continue
      fields.push(decodeField(cr.subarray(fieldStart, j)))
      fieldStart = j + 1
    }
    lines.push(fields.join("|"))
    start = i + 1
  }
  return lines.join("\n")
}

function readText(file: string, kind: string): string {
  const buffer = readFileSync(file)
  if (kind === "ini") return decodeIni(buffer)
  return buffer.toString("utf-8")
}

function categoryOf(kind: string, prefixed: boolean): Category {
  if (kind === "md" || kind === "txt" || kind === "pdf") return "doc"
  if (kind === "ini") return prefixed ? "lang" : "data"
  if (CURATED.has(kind)) return "curated"
  if (DLL.has(kind)) return "dll"
  if (PIPELINE.has(kind)) return "pipeline"
  return "work"
}

function describe(file: string, kind: string, prefixed: boolean): string {
  if (!TEXT.has(kind)) return `${path.basename(file)} (${kind})`
  try {
    const body = readText(file, kind).split("\n").slice(0, 6).join("\n")
    const heading = body.match(/^#\s+(.+)$/m)?.[1]
    if (heading) return heading.trim().slice(0, 200)
    const firstKey = body.split("\n").find((line) => line.includes("|"))?.split("|")[0]
    if (firstKey) return `chaves .ini (ex.: ${firstKey.trim().slice(0, 80)})`
    const firstLine = body.split("\n").find((line) => line.trim())
    if (firstLine) return firstLine.trim().slice(0, 120)
  } catch {}
  return path.basename(file)
}

function walk(root: string, prefix: string, entries: Entry[]) {
  const visit = (dir: string) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(item.name) || SKIP_BACKUP.test(item.name)) continue
      const full = path.join(dir, item.name)
      if (item.isDirectory()) { visit(full); continue }
      if (!item.isFile()) continue
      const rel = path.relative(root, full).split(path.sep).join("/")
      const kind = path.extname(item.name).slice(1).toLowerCase() || "file"
      const stat = statSync(full)
      const meta: Record<string, string | number> = { bytes: stat.size }
      const body = TEXT.has(kind) ? readText(full, kind) : undefined
      if (body !== undefined) meta.lines = body.split("\n").length - 1
      const category = categoryOf(kind, prefix !== "")
      const id = prefix ? `${prefix}/${rel}` : rel
      entries.push({
        id,
        category,
        name: item.name,
        description: describe(full, kind, prefix !== ""),
        path: rel,
        kind,
        tags: [...new Set([category, kind, prefix, ...rel.split("/").slice(0, -1)].filter(Boolean))],
        meta,
      })
    }
  }
  visit(root)
}

// Grava caminhos portaveis: HOME e o data dir do app viram {env:...}.
const portable = (value: string) => {
  const home = process.env.HOME
  const data = process.env.MAKAICODE_DATA_DIR
  let out = value
  if (data && out.startsWith(data)) out = `{env:MAKAICODE_DATA_DIR}${out.slice(data.length)}`
  if (home && out.startsWith(home)) out = `{env:HOME}${out.slice(home.length)}`
  return out
}

const args = process.argv.slice(2)
if (args.length < 2) {
  console.error("uso: bun traducao-manifest.ts <manifest-de-saida> <raiz> [<raiz> ...]  (raiz: caminho ou prefixo=:caminho)")
  process.exit(2)
}
const out = path.resolve(args[0]!)
const roots: Record<string, string[]> = {}
const entries: Entry[] = []
for (const spec of args.slice(1)) {
  const sep = spec.indexOf("=:")
  const prefix = sep >= 0 ? spec.slice(0, sep) : ""
  const root = path.resolve(sep >= 0 ? spec.slice(sep + 2) : spec)
  if (!existsSync(root)) {
    console.error(`raiz inexistente, ignorada: ${root}`)
    continue
  }
  const key = prefix || "."
  if (!roots[key]) roots[key] = []
  roots[key].push(portable(root))
  const before = entries.length
  walk(root, prefix, entries)
  console.error(`${prefix || "(projeto)"}: ${entries.length - before} entradas em ${root}`)
}
entries.sort((a, b) => a.id.localeCompare(b.id))
const counts: Record<string, number> = {}
for (const entry of entries) counts[entry.category] = (counts[entry.category] ?? 0) + 1
const first = (values?: string[]) => (values && values[0]) || ""
const manifest = { version: 1, generated: new Date().toISOString(), root: first(roots["."]) || first(Object.values(roots)[0]), roots, counts, entries }
writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n")
console.log(`${entries.length} entradas -> ${out}`)
for (const [category, count] of Object.entries(counts)) console.log(`  ${category}: ${count}`)
