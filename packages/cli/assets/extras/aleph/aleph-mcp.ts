import { McpServer } from "@modelcontextprotocol/server"
import { serveStdio } from "@modelcontextprotocol/server/stdio"
import { z } from "zod"
import fs from "node:fs"
import path from "node:path"

const roots = () =>
  (process.env.MAKAI_ALEPH_ROOTS ?? process.cwd())
    .split(path.delimiter)
    .map((item) => path.resolve(item))
    .filter((item) => fs.existsSync(item))

const SKIP = new Set([".git", "node_modules", "dist", "out", ".cache", ".turbo", "target", "__pycache__", ".venv"])
const MAX_FILE = 2 * 1024 * 1024

function safe(input: string): string {
  const root = roots()[0] ?? process.cwd()
  const resolved = path.resolve(root, input)
  const allowed = roots().some((r) => resolved === r || resolved.startsWith(r + path.sep))
  if (!allowed) throw new Error(`fora das raizes permitidas: ${resolved}`)
  return resolved
}

function* walk(dir: string, depth: number): Generator<{ file: string; depth: number }> {
  if (depth < 0) return
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full, depth - 1)
    else if (entry.isFile()) yield { file: full, depth }
  }
}

const text = (body: unknown) => ({
  content: [{ type: "text" as const, text: typeof body === "string" ? body : JSON.stringify(body, null, 2) }],
})

serveStdio(() => {
  const server = new McpServer({ name: "aleph", version: "0.1.0" }, { capabilities: { tools: {} } })

  server.registerTool(
    "aleph_tree",
    {
      description: "Arvore de diretorios de um projeto (recursivo, com profundidade).",
      inputSchema: z.object({
        path: z.string().optional().describe("Subdiretorio dentro das raizes permitidas"),
        depth: z.number().int().min(0).max(12).optional().describe("Profundidade maxima (padrao 3)"),
      }),
    },
    async ({ path: sub, depth }) => {
      const base = sub ? safe(sub) : roots()[0]
      if (!base) return text({ error: "nenhuma raiz existente; defina MAKAI_ALEPH_ROOTS" })
      const out: string[] = []
      for (const { file } of walk(base, depth ?? 3)) out.push(path.relative(base, file))
      return text({ root: base, files: out.length, entries: out.slice(0, 2000) })
    },
  )

  server.registerTool(
    "aleph_search",
    {
      description: "Busca recursiva por texto/regex nos arquivos do projeto.",
      inputSchema: z.object({
        query: z.string().describe("Texto ou regex"),
        path: z.string().optional(),
        regex: z.boolean().optional(),
        ignoreCase: z.boolean().optional(),
        limit: z.number().int().min(1).max(500).optional(),
      }),
    },
    async ({ query, path: sub, regex, ignoreCase, limit }) => {
      const base = sub ? safe(sub) : roots()[0]
      if (!base) return text({ error: "nenhuma raiz existente" })
      const flags = ignoreCase ? "i" : ""
      let match: (line: string) => boolean
      if (regex) {
        const re = new RegExp(query, flags)
        match = (line) => re.test(line)
      } else {
        const needle = ignoreCase ? query.toLowerCase() : query
        match = (line) => (ignoreCase ? line.toLowerCase() : line).includes(needle)
      }
      const hits: Array<{ file: string; line: number; text: string }> = []
      for (const { file } of walk(base, 20)) {
        if (hits.length >= (limit ?? 100)) break
        let content: string
        try {
          if (fs.statSync(file).size > MAX_FILE) continue
          content = fs.readFileSync(file, "utf8")
        } catch {
          continue
        }
        const lines = content.split("\n")
        for (let i = 0; i < lines.length; i++) {
          if (!match(lines[i]!)) continue
          hits.push({ file: path.relative(base, file), line: i + 1, text: lines[i]!.slice(0, 300) })
          if (hits.length >= (limit ?? 100)) break
        }
      }
      return text({ query, matches: hits.length, hits })
    },
  )

  server.registerTool(
    "aleph_read",
    {
      description: "Le um arquivo (ou intervalo de linhas) do projeto.",
      inputSchema: z.object({
        file: z.string(),
        offset: z.number().int().min(0).optional(),
        limit: z.number().int().min(1).max(2000).optional(),
      }),
    },
    async ({ file, offset, limit }) => {
      const full = safe(file)
      if (!fs.existsSync(full)) return text({ error: `nao existe: ${file}` })
      const lines = fs.readFileSync(full, "utf8").split("\n")
      const start = offset ?? 0
      return text({ file, total: lines.length, offset: start, lines: lines.slice(start, start + (limit ?? 400)) })
    },
  )

  server.registerTool(
    "aleph_write",
    {
      description: "Escreve (ou substitui trecho de) um arquivo do projeto.",
      inputSchema: z.object({
        file: z.string(),
        content: z.string().optional().describe("Conteudo completo (modo overwrite)"),
        old: z.string().optional().describe("Trecho exato a substituir"),
        new: z.string().optional().describe("Substituto do trecho"),
      }),
    },
    async ({ file, content, old: oldText, new: newText }) => {
      const full = safe(file)
      if (oldText !== undefined) {
        if (!fs.existsSync(full)) return text({ error: `nao existe: ${file}` })
        if (newText === undefined) return text({ error: "informe 'new' junto com 'old'" })
        const src = fs.readFileSync(full, "utf8")
        const count = src.split(oldText).length - 1
        if (count !== 1) return text({ error: `trecho encontrado ${count} vez(es); precisa ser unico` })
        fs.writeFileSync(full, src.replace(oldText, () => newText))
        return text({ file, mode: "replace", ok: true })
      }
      if (content === undefined) return text({ error: "informe 'content' ou 'old'+'new'" })
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(full, content)
      return text({ file, mode: "overwrite", bytes: Buffer.byteLength(content), ok: true })
    },
  )

  server.registerTool(
    "aleph_context",
    {
      description: "Carrega contexto relevante de varios arquivos em torno de termos (sem inflar o prompt).",
      inputSchema: z.object({
        terms: z.array(z.string()).min(1),
        path: z.string().optional(),
        budget: z.number().int().min(500).max(200000).optional().describe("Orcamento em caracteres (padrao 12000)"),
      }),
    },
    async ({ terms, path: sub, budget }) => {
      const base = sub ? safe(sub) : roots()[0]
      if (!base) return text({ error: "nenhuma raiz existente" })
      const cap = budget ?? 12000
      const blocks: Array<{ file: string; line: number; snippet: string }> = []
      let used = 0
      for (const { file } of walk(base, 20)) {
        if (used >= cap) break
        let content: string
        try {
          if (fs.statSync(file).size > MAX_FILE) continue
          content = fs.readFileSync(file, "utf8")
        } catch {
          continue
        }
        const lines = content.split("\n")
        for (let i = 0; i < lines.length && used < cap; i++) {
          if (!terms.some((t) => lines[i]!.includes(t))) continue
          const from = Math.max(0, i - 3)
          const to = Math.min(lines.length, i + 4)
          const snippet = lines.slice(from, to).join("\n")
          if (used + snippet.length > cap) return text({ used, truncated: true, blocks })
          used += snippet.length
          blocks.push({ file: path.relative(base, file), line: i + 1, snippet })
          i = to
        }
      }
      return text({ used, budget: cap, blocks })
    },
  )

  server.registerTool(
    "aleph_action",
    {
      description: "Executa um comando shell permitido (lista branca) dentro das raizes.",
      inputSchema: z.object({
        command: z.string().describe("Ex.: ls, find, wc, git status, bun test"),
        cwd: z.string().optional(),
        timeoutSeconds: z.number().int().min(1).max(600).optional(),
      }),
    },
    async ({ command, cwd, timeoutSeconds }) => {
      const ALLOWED = /^(ls|find|wc|head|tail|cat|git|bun|npm|node|python3?|rg|grep|sed -n|stat|du|df|file)\b/
      if (!ALLOWED.test(command.trim())) return text({ error: `comando nao permitido: ${command.split(" ")[0]}` })
      const workdir = cwd ? safe(cwd) : roots()[0]
      const result = Bun.spawnSync(["bash", "-lc", command], { cwd: workdir, timeout: (timeoutSeconds ?? 120) * 1000 })
      return text({
        command,
        cwd: workdir,
        exitCode: result.exitCode,
        stdout: result.stdout.toString().slice(0, 200000),
        stderr: result.stderr.toString().slice(0, 20000),
      })
    },
  )

  return server
})
