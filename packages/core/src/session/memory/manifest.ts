export type EvidenceKind = "VERIFIED" | "OBSERVED" | "HYPOTHESIS" | "FAILED" | "SUPERSEDED" | "COMPLETED"

export interface Evidence {
  kind: EvidenceKind
  source: string
  text: string
  messageID?: string
  toolCallID?: string
  artifact?: string
  ts: number
}

export interface Decision {
  id: string
  title: string
  decision: string
  why: string
  evidence: Evidence[]
  status: "active" | "superseded"
}

export interface Task {
  id: string
  title: string
  status: "pending" | "done" | "blocked"
  note?: string
  evidence?: Evidence
}

export interface Manifest {
  v: 1
  sessionID: string
  updatedAt: number
  goal: string
  rules: string[]
  constraints: string[]
  decisions: Decision[]
  progress: string[]
  todos: Task[]
  files: string[]
  tools: Array<{ name: string; server?: string; status: string; lastError?: string; ts: number }>
  skills: Array<{ name: string; path?: string; hash?: string }>
  errors: string[]
  next: string[]
  pointers: Array<{ kind: string; ref: string; note?: string; ts: number }>
}

export function empty(sessionID: string): Manifest {
  return { v: 1, sessionID, updatedAt: Date.now(), goal: "", rules: [], constraints: [], decisions: [], progress: [], todos: [], files: [], tools: [], skills: [], errors: [], next: [], pointers: [] }
}

function cap<T>(xs: T[], n: number) { return xs.length > n ? xs.slice(xs.length - n) : xs }
function uniq(xs: string[]) { return [...new Set(xs.filter(Boolean))] }

export function merge(prev: Manifest, next: Partial<Manifest>): Manifest {
  const todos = new Map<string, Task>()
  for (const t of prev.todos) todos.set(t.id || t.title, t)
  for (const t of next.todos ?? []) {
    const k = t.id || t.title
    const old = todos.get(k)
    if (old?.status === "done" && t.status !== "done") continue
    todos.set(k, { ...(old ?? t), ...t })
  }
  const decisions = new Map<string, Decision>()
  for (const d of prev.decisions) decisions.set(d.id || d.title, d)
  for (const d of next.decisions ?? []) {
    const k = d.id || d.title
    const old = decisions.get(k)
    if (old?.status === "superseded" && d.status !== "superseded") continue
    decisions.set(k, { ...(old ?? d), ...d, evidence: cap([...(old?.evidence ?? []), ...(d.evidence ?? [])], 8) })
  }
  return {
    ...prev,
    ...next,
    v: 1,
    sessionID: prev.sessionID,
    updatedAt: Date.now(),
    rules: uniq([...(prev.rules ?? []), ...(next.rules ?? [])]).slice(-40),
    constraints: uniq([...(prev.constraints ?? []), ...(next.constraints ?? [])]).slice(-40),
    decisions: cap([...decisions.values()], 60),
    progress: cap(uniq([...(prev.progress ?? []), ...(next.progress ?? [])]), 60),
    todos: cap([...todos.values()], 60),
    files: cap(uniq([...(prev.files ?? []), ...(next.files ?? [])]), 80),
    tools: cap([...(prev.tools ?? []), ...(next.tools ?? [])].filter(t=>t?.name), 80),
    skills: cap([...(prev.skills ?? []), ...(next.skills ?? [])].filter(s=>s?.name), 60),
    errors: cap(uniq([...(prev.errors ?? []), ...(next.errors ?? [])]), 60),
    next: cap((next.next?.length ? next.next : prev.next) ?? [], 12),
    pointers: cap([...(prev.pointers ?? []), ...(next.pointers ?? [])], 120),
  }
}

// Heuristic extraction from real session messages (deterministic, no model).
export function extract(sessionID: string, messages: ReadonlyArray<any>, prev?: Manifest): Manifest {
  const m = prev ?? empty(sessionID)
  const rules: string[] = []
  const files: string[] = []
  const errors: string[] = []
  const progress: string[] = []
  const tools: Manifest["tools"] = []
  const pointers: Manifest["pointers"] = []
  for (const msg of messages as any[]) {
    if (msg.type === "user") {
      const text = msg.text ?? (msg.content ?? []).map((c:any)=>c?.text ?? "").join("\n")
      for (const line of String(text).split(/\n/)) {
        const t = line.trim()
        if (/^(never|do not|don't|n[oã]o|nunca|sempre|must not|must)\b/i.test(t) && t.length < 240) rules.push(t)
      }
      pointers.push({ kind: "user", ref: String(msg.id ?? ""), note: String(text).slice(0,120), ts: Date.now() })
    }
    if (msg.type === "assistant") {
      const parts: any[] = msg.content ?? []
      for (const p of parts) {
        if (p?.type === "tool") {
          const name = p.name ?? "tool"
          const status = p.state?.status ?? "unknown"
          const err = p.state?.status === "error" ? String(p.state?.error?.message ?? "").slice(0,200) : undefined
          tools.push({ name, status, lastError: err, ts: Date.now() })
          if (err) errors.push(name + ": " + err)
          const inp = p.state?.input ?? {}
          const path = inp.path ?? inp.filePath ?? inp.file_path
          if (typeof path === "string" && path.includes("/")) files.push(path)
          pointers.push({ kind: "tool", ref: String(p.id ?? name), note: name + ":" + status, ts: Date.now() })
        }
        if (p?.type === "text" && typeof p.text === "string") {
          for (const line of p.text.split(/\n/)) {
            const t = line.trim()
            if (/^(done|fixed|corrig|conclu|implemented|verific)/i.test(t) && t.length < 220) progress.push(t)
          }
        }
      }
    }
  }
  return merge(m, { rules, files, errors, progress, tools, pointers })
}

export function render(manifest: Manifest, maxChars = 4000): string {
  const lines: string[] = []
  lines.push("<memory-anchor>")
  lines.push("session=" + manifest.sessionID + " updated=" + new Date(manifest.updatedAt).toISOString())
  if (manifest.goal) lines.push("goal: " + manifest.goal)
  if (manifest.rules.length) { lines.push("rules (verbatim):"); for (const r of manifest.rules.slice(-20)) lines.push("- " + r) }
  if (manifest.todos.length) { lines.push("todos:"); for (const t of manifest.todos.slice(-15)) lines.push("- [" + t.status + "] " + t.title + (t.note ? " :: " + t.note : "")) }
  if (manifest.decisions.length) { lines.push("decisions:"); for (const d of manifest.decisions.filter(d=>d.status!=="superseded").slice(-10)) lines.push("- " + d.title + ": " + d.decision + (d.why ? " (why: " + d.why + ")" : "")) }
  if (manifest.next.length) { lines.push("next:"); for (const n of manifest.next.slice(-6)) lines.push("- " + n) }
  if (manifest.files.length) lines.push("files: " + manifest.files.slice(-15).join(", "))
  if (manifest.errors.length) { lines.push("errors:"); for (const e of manifest.errors.slice(-8)) lines.push("- " + e) }
  if (manifest.tools.length) {
    const last = manifest.tools.slice(-10).map(t=>t.name + "=" + t.status + (t.lastError ? "(" + t.lastError.slice(0,60) + ")" : ""))
    lines.push("tools(recent): " + last.join("; "))
  }
  if (manifest.pointers.length) lines.push("evidence-pointers: " + manifest.pointers.slice(-8).map(p=>p.kind + ":" + p.ref).join(", "))
  lines.push("note: index only; original messages are source of truth. verify tool availability before reuse.")
  lines.push("</memory-anchor>")
  let out = lines.join("\n")
  if (out.length > maxChars) out = out.slice(0, maxChars) + "\n...(truncated)</memory-anchor>"
  return out
}
