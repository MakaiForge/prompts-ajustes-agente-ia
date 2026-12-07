import type { ConfigEntry, ModelInfo } from "@opencode/client"
import { Locale } from "./locale"

const RESERVE_MIN = 16_000

export function contextCeiling(limit: ModelInfo["limit"], buffer?: number) {
  const window = limit.input || limit.context
  if (window <= 0) return
  if (buffer !== undefined) return window - buffer
  const output = limit.output ?? 0
  const reserve =
    window <= 65_536 && output > 0
      ? Math.min(output + Math.floor(window * 0.05), Math.floor(window * 0.5))
      : Math.max(Math.floor(window * 0.1), window >= 2 * RESERVE_MIN ? RESERVE_MIN : 0)
  return window - Math.max(Math.floor(window * 0.1), reserve)
}

export function compactionBuffer(
  entries: readonly ConfigEntry[] | undefined,
  _model: Pick<ModelInfo, "id"> | undefined,
) {
  if (!entries?.length) return
  const compaction = entries.findLast((entry) => {
    if (entry.type !== "document") return false
    const value = (entry.info as Record<string, unknown>).compaction
    return typeof value === "object" && value !== null
  })
  if (!compaction || compaction.type !== "document") return
  const value = (compaction.info as Record<string, unknown>).compaction
  if (value && typeof value === "object") {
    const buffer = (value as { buffer?: unknown }).buffer
    if (typeof buffer === "number") return buffer
  }
}

export function contextStatus(
  usage: { tokens: number; model?: ModelInfo },
  entries?: readonly ConfigEntry[],
) {
  const limit = usage.model?.limit
  if (!limit) return
  const ceiling = contextCeiling(limit, compactionBuffer(entries, usage.model))
  if (ceiling === undefined || !Number.isFinite(ceiling) || ceiling <= 0) return
  const percent = Math.min(100, Math.max(0, Math.round((usage.tokens / ceiling) * 100)))
  return {
    ceiling,
    percent,
    remaining: Math.max(0, ceiling - usage.tokens),
  }
}

export function contextBar(percent: number, width = 8) {
  const filled = Math.max(0, Math.min(width, Math.round((percent / 100) * width)))
  return { filled, empty: width - filled }
}

export function formatContextBar(percent: number, remaining?: number, width = 8) {
  const bar = contextBar(percent, width)
  const text = `${"█".repeat(bar.filled)}${"░".repeat(bar.empty)} ${percent}%`
  return remaining === undefined ? text : `${text} · faltam ${Locale.number(remaining)}`
}
