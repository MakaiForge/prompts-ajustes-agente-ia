import { CompactionManifest } from "./compaction-manifest.js"

export namespace CompactionRecovery {
  export interface RecoverySource {
    sessionID: string
    messages: ReadonlyArray<any>
  }

  export function expand(index: CompactionManifest.Index, ref: { id?: string; messageID?: string; tool?: string; path?: string; kind?: CompactionManifest.Kind }, source: RecoverySource) {
    const hits = CompactionManifest.findByRef(index, ref)
    const out: any[] = []
    for (const h of hits) {
      const msg = source.messages.find((m: any) => String(m?.id ?? "") === String(h.messageID ?? ""))
      if (!msg) continue
      if (h.kind === "tool_call" || h.kind === "tool_result" || h.kind === "mcp_tool") {
        const parts = Array.isArray((msg as any).parts) ? (msg as any).parts : Array.isArray((msg as any).content) ? (msg as any).content : []
        const part = parts.find((p: any) => String(p?.id ?? "") === h.id.replace(/^(tool|result):/, "") || p?.name === h.tool)
        out.push({ ref: h, messageID: msg.id, part: part ?? null })
      } else {
        out.push({ ref: h, message: msg })
      }
    }
    return { hits: hits.length, results: out }
  }

  export function describe(index: CompactionManifest.Index) {
    return {
      v: index.v,
      sessionID: index.sessionID,
      fromSeq: index.fromSeq,
      toSeq: index.toSeq,
      entries: index.entries.length,
      files: index.files.length,
      errors: index.errors.length,
      tools: index.tools.length,
      mcp: index.mcp.length,
    }
  }
}
