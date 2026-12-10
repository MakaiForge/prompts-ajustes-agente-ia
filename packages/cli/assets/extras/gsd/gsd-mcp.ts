import { McpServer } from "@modelcontextprotocol/server"
import { serveStdio } from "@modelcontextprotocol/server/stdio"
import { z } from "zod"
import fs from "node:fs"
import path from "node:path"

const project = (input?: string) => path.resolve(process.env.MAKAI_GSD_PROJECT ?? input ?? process.cwd())
const planning = (input?: string) => path.join(project(input), ".planning")

function insideProject(input: string, file: string): string {
  const root = planning(input)
  const full = path.resolve(root, file)
  if (full !== root && !full.startsWith(root + path.sep)) throw new Error(`fora de .planning: ${full}`)
  return full
}

const read = (file: string): string => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "")

function phases(root: string): Array<{ number: number; title: string; done: number; todo: number }> {
  const roadmap = read(path.join(root, "ROADMAP.md"))
  const found = new Map<number, { number: number; title: string; done: number; todo: number }>()
  for (const line of roadmap.split("\n")) {
    const m = line.match(/(?:^|[\s*#-])(?:phase|fase)\s+(\d+)\s*[:.\-–]?\s*(.*)/i)
    if (m) {
      const number = Number(m[1])
      const entry = found.get(number) ?? { number, title: m[2]!.replace(/[*#]/g, "").trim(), done: 0, todo: 0 }
      if (m[2] && !entry.title) entry.title = m[2]
      found.set(number, entry)
      continue
    }
    const current = [...found.values()].at(-1)
    if (!current) continue
    if (/^\s*[-*]\s*\[[xX]\]/.test(line)) current.done++
    else if (/^\s*[-*]\s*\[ \]/.test(line)) current.todo++
  }
  return [...found.values()].sort((a, b) => a.number - b.number)
}

function currentPhase(root: string): number | undefined {
  const state = read(path.join(root, "STATE.md"))
  const m = state.match(/^\s*(?:current[_ ]?phase|phase|fase)\s*[:=]\s*(\d+)/im)
  return m ? Number(m[1]) : undefined
}

const text = (body: unknown) => ({
  content: [{ type: "text" as const, text: typeof body === "string" ? body : JSON.stringify(body, null, 2) }],
})

serveStdio(() => {
  const server = new McpServer({ name: "gsd", version: "0.1.0" }, { capabilities: { tools: {} } })

  server.registerTool(
    "gsd_status",
    {
      description: "Resumo do estado .planning: projeto, fase atual, progresso e arquivos.",
      inputSchema: z.object({ project: z.string().optional() }),
    },
    async ({ project: input }) => {
      const root = planning(input)
      if (!fs.existsSync(root)) return text({ ok: false, error: `sem .planning em ${project(input)}` })
      const list = phases(root)
      const done = list.reduce((sum, p) => sum + p.done, 0)
      const todo = list.reduce((sum, p) => sum + p.todo, 0)
      const projectMd = read(path.join(root, "PROJECT.md"))
      return text({
        ok: true,
        project: project(input),
        planning: root,
        name: projectMd.match(/^#\s+(.+)/m)?.[1]?.trim() ?? path.basename(project(input)),
        currentPhase: currentPhase(root) ?? null,
        phases: list.length,
        tasks: { done, todo },
        files: fs.readdirSync(root).slice(0, 50),
      })
    },
  )

  server.registerTool(
    "gsd_phase",
    {
      description: "Lista, inicia ou conclui fases do roadmap (.planning/ROADMAP.md + STATE.md).",
      inputSchema: z.object({
        project: z.string().optional(),
        action: z.enum(["list", "next", "start", "complete"]).optional(),
        phase: z.number().int().min(0).optional(),
      }),
    },
    async ({ project: input, action, phase }) => {
      const root = planning(input)
      const list = phases(root)
      if (!fs.existsSync(root)) return text({ error: `sem .planning em ${project(input)}` })
      const act = action ?? "list"
      if (act === "list") return text({ current: currentPhase(root) ?? null, phases: list })
      const target = phase ?? (act === "next" ? Math.max(0, ...list.map((p) => p.number)) + 1 : currentPhase(root))
      if (target === undefined) return text({ error: "nenhuma fase atual; informe phase" })
      const stateFile = path.join(root, "STATE.md")
      const state = read(stateFile)
      const line = `current_phase: ${target}\n`
      const updated = /^\s*(current[_ ]?phase|phase|fase)\s*[:=]/im.test(state)
        ? state.replace(/^\s*(current[_ ]?phase|phase|fase)\s*[:=].*$/im, line.trim())
        : `${line}${state}`
      fs.writeFileSync(stateFile, updated)
      const entry = list.find((p) => p.number === target)
      return text({ ok: true, action: act, phase: target, title: entry?.title ?? null, state: stateFile })
    },
  )

  server.registerTool(
    "gsd_state",
    {
      description: "Le, escreve ou acrescenta arquivos de estado dentro de .planning.",
      inputSchema: z.object({
        project: z.string().optional(),
        action: z.enum(["read", "write", "append"]),
        file: z.string().describe("Ex.: STATE.md, ROADMAP.md, phases/01.md"),
        content: z.string().optional(),
      }),
    },
    async ({ project: input, action, file, content }) => {
      const full = insideProject(input ?? "", file)
      if (action === "read") return text({ file, exists: fs.existsSync(full), content: read(full) })
      if (content === undefined) return text({ error: "informe content" })
      fs.mkdirSync(path.dirname(full), { recursive: true })
      if (action === "append") fs.appendFileSync(full, content)
      else fs.writeFileSync(full, content)
      return text({ ok: true, action, file, bytes: Buffer.byteLength(content) })
    },
  )

  server.registerTool(
    "gsd_command",
    {
      description: "Executa um comando GSD dentro do projeto (whitelist: plan, execute, verify, status, roadmap, phase).",
      inputSchema: z.object({
        project: z.string().optional(),
        command: z.string(),
        args: z.array(z.string()).optional(),
        confirm: z.boolean().optional(),
      }),
    },
    async ({ project: input, command, args, confirm }) => {
      const ALLOWED = new Set(["plan", "execute", "verify", "status", "roadmap", "phase"])
      if (!ALLOWED.has(command)) return text({ error: `comando nao permitido: ${command}`, allowed: [...ALLOWED] })
      const cwd = project(input)
      const cli = Bun.which("gsd")
      const argv = cli ? [cli, command, ...(args ?? [])] : ["bash", "-lc", `gsd ${command} ${(args ?? []).join(" ")}`]
      if (!confirm) return text({ dryRun: true, command: argv, cwd, cli: cli ?? null })
      const result = Bun.spawnSync(argv, { cwd, timeout: 600_000 })
      return text({
        command: argv.join(" "),
        cwd,
        exitCode: result.exitCode,
        stdout: result.stdout.toString().slice(0, 200000),
        stderr: result.stderr.toString().slice(0, 20000),
      })
    },
  )

  return server
})
