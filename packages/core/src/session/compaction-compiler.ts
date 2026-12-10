export namespace CompactionCompiler {
  export interface ToolPartLike {
    type?: string
    id?: string
    name?: string
    state?: { status?: string; input?: any; content?: any; error?: any; metadata?: any }
  }
  export interface MsgLike {
    id?: string
    type?: string
    seq?: number
    text?: string
    content?: any[]
  }

  export interface CompileOptions {
    maxToolOutputChars?: number
    keepRecentToolResults?: number
    dropErroredToolInputAfter?: number
  }

  const defaultOpts: Required<CompileOptions> = {
    maxToolOutputChars: 1200,
    keepRecentToolResults: 8,
    dropErroredToolInputAfter: 600,
  }

  const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n) + "\n[truncated]")

  export function dedupeToolCalls(messages: MsgLike[]) {
    const seen = new Map<string, string>()
    let dropped = 0
    for (const msg of messages) {
      if (msg?.type !== "assistant" || !Array.isArray((((msg as any).parts ?? msg.content) as any[]))) continue
      for (const part of (((msg as any).parts ?? msg.content) as any[]) as ToolPartLike[]) {
        if (part?.type !== "tool") continue
        const status = part.state?.status
        if (status !== "completed" && status !== "error") continue
        const sig = JSON.stringify([part.name ?? "", part.state?.input ?? ""])
        const prev = seen.get(sig)
        if (prev && status === "completed") {
          // keep latest completed result; mark previous duplicate as compacted ref (do not remove pair)
          for (const m2 of messages) {
            if (m2?.type !== "assistant" || !Array.isArray((((m2 as any).parts ?? m2.content) as any[]))) continue
            for (const p2 of (((m2 as any).parts ?? m2.content) as any[]) as ToolPartLike[]) {
              if (p2?.id === prev && p2?.state?.status === "completed") {
                p2.state = { ...(p2.state ?? {}), content: [{ type: "text", text: "[deduped: see later identical tool result]" }] as any }
                dropped++
              }
            }
          }
        }
        if (part.id) seen.set(sig, part.id)
      }
    }
    return { messages, dropped }
  }

  export function trimToolOutputs(messages: MsgLike[], opts: CompileOptions = {}) {
    const o = { ...defaultOpts, ...opts }
    let trimmed = 0
    const toolParts: ToolPartLike[] = []
    for (const msg of messages) {
      if (msg?.type !== "assistant" || !Array.isArray((((msg as any).parts ?? msg.content) as any[]))) continue
      for (const p of (((msg as any).parts ?? msg.content) as any[]) as ToolPartLike[]) if (p?.type === "tool") toolParts.push(p)
    }
    const keepN = Math.max(0, o.keepRecentToolResults|0)
    const keep = new Set((keepN === 0 ? [] : toolParts.slice(-keepN)).map(p => p.id).filter(Boolean))
    for (const p of toolParts) {
      if (p.id && keep.has(p.id)) continue
      const st = p.state
      if (!st) continue
      if (st.status === "completed") {
        const raw = typeof st.content === "string" ? st.content : JSON.stringify(st.content ?? "")
        if (raw.length > o.maxToolOutputChars) {
          st.content = [{ type: "text", text: clip(raw, o.maxToolOutputChars) }] as any
          trimmed++
        }
      }
      if (st.status === "error") {
        const raw = JSON.stringify(st.error ?? "")
        if (raw.length > o.dropErroredToolInputAfter) {
          st.input = { _trimmed: true }
          trimmed++
        }
      }
    }
    return { messages, trimmed }
  }

  export function compile(messages: MsgLike[], opts: CompileOptions = {}) {
    // work on shallow clones to avoid mutating original store objects
    const cloned = messages.map(m => ({ ...m, content: Array.isArray((((m as any).parts ?? m.content) as any[])) ? (((m as any).parts ?? m.content) as any[]).map((p: any) => p?.type === "tool" ? ({ ...p, state: p.state ? { ...p.state } : p.state }) : p) : (((m as any).parts ?? m.content) as any[]) }))
    const a = dedupeToolCalls(cloned)
    const b = trimToolOutputs(a.messages, opts)
    return { messages: b.messages, stats: { deduped: a.dropped, trimmed: b.trimmed } }
  }
}
