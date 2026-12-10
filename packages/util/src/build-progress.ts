/**
 * Turns a stream of build/task log text into the few lines worth showing in the chat.
 *
 * Builds and long scripts print a lot, most of it noise; the interesting part is the shape of the
 * run: which stage started, which finished and how long it took, and how it ended. This parser is
 * fed one chunk at a time (the incremental shell output) and keeps only whole lines, so a line that
 * arrives in two reads is not counted twice.
 *
 * It understands the markers Makai's own scripts print:
 *   [build 11:35:03 +129.0s] cli-linux-x64: preparando assets do bootstrap
 *   [build-makai] ok: bun test src/tool/plugin/ (2.1s) [11:32:50 +2.2s]
 *   BUILD_EXIT=0
 * plus generic ones (error, failed, warning, done, success) so it also works for other tools.
 */

/** What a kept line means: a stage moving, a problem, or the end of the run. */
export type BuildLineKind = "stage" | "step" | "error" | "warning" | "done" | "exit"

export type BuildLine = {
  readonly kind: BuildLineKind
  /** The line without its marker prefix or escape codes, trimmed. */
  readonly text: string
  /** Stage name when the line carries one (target, step...). */
  readonly stage?: string
  /** Seconds reported by the line itself, when it prints its duration. */
  readonly seconds?: number
  /** Exit code for a BUILD_EXIT line. */
  readonly exit?: number
}

const ESCAPE = /\x1b\[[0-9;]*[A-Za-z]/g

/** Strips ANSI escapes, as logs from vite/rolldown come colored. */
export function stripAnsi(text: string): string {
  return text.replace(ESCAPE, "")
}

const STAGE = /^\[build (\d{2}:\d{2}:\d{2}) \+([\d.]+)s\]\s*(.+)$/
const STEP_OK = /^\[build-makai\] ok:\s*(.+?)\s*\((\d+(?:\.\d+)?)s\)/
const STEP_FAIL = /^\[build-makai\] FALHOU no passo:\s*(.+?)\s*\(exit (-?\d+)\)/
const EXIT = /^BUILD_EXIT=(-?\d+)$/
const ERROR = /(^|\s)(error|erro)\b|\berror TS\d+|failed|FALHOU|Cannot find|not found/i
const WARNING = /(^|\s)(warning|aviso)\b/i
const DONE = /\b(conclu[ií]do|complete|success|pronto|finished|built in)\b/i

/** One whole log line, classified. Returns undefined for noise. */
export function classifyBuildLine(raw: string): BuildLine | undefined {
  const line = stripAnsi(raw).replace(/\r$/, "").trimEnd()

  if (!line.trim()) return undefined

  const exit = EXIT.exec(line.trim())
  if (exit) return { kind: "exit", text: line.trim(), exit: Number(exit[1]) }

  const stage = STAGE.exec(line)
  if (stage) {
    const rest = stage[3]!.trim()
    const stageName = rest.includes(":") ? rest.slice(0, rest.indexOf(":")).trim() : undefined
    return { kind: "stage", text: rest, stage: stageName, seconds: Number(stage[2]) }
  }

  const failed = STEP_FAIL.exec(line)
  if (failed) return { kind: "error", text: failed[1]!.trim(), exit: Number(failed[2]) }

  const ok = STEP_OK.exec(line)
  if (ok) return { kind: "step", text: ok[1]!.trim(), seconds: Number(ok[2]) }

  if (ERROR.test(line)) return { kind: "error", text: line.trim() }
  if (WARNING.test(line)) return { kind: "warning", text: line.trim() }
  if (DONE.test(line)) return { kind: "done", text: line.trim() }

  return undefined
}

/** How many interesting lines a summary keeps: the head (setup) and the tail (where it ended). */
const SUMMARY_LINES = 40

/**
 * A compact feed of a whole log: drops repeated lines, keeps the first and last lines when it is long, and says how
 * many were left out. This is what the agent gets instead of the raw output of a finished background job.
 */
export function summarizeBuildLog(text: string, limit = SUMMARY_LINES): string | undefined {
  const progress = createBuildProgress()
  const lines = [...progress.push(text.replace(/\r\n?/g, "\n") + "\n"), ...progress.flush()]
  if (lines.length === 0) return undefined
  const unique = lines.filter((line, index) => {
    const previous = lines[index - 1]
    return !previous || previous.kind !== line.kind || previous.text !== line.text
  })
  const exit = progress.exitCode()
  const shown =
    unique.length <= limit
      ? unique
      : [
          ...unique.slice(0, Math.ceil(limit / 2)),
          { kind: "warning" as const, text: `... ${unique.length - limit} linhas omitidas ...` },
          ...unique.slice(-Math.floor(limit / 2)),
        ]
  const body = shown.map((line) => {
    const seconds = line.seconds !== undefined ? ` (${line.seconds}s)` : ""
    return `${line.kind === "error" ? "ERROR" : line.kind === "stage" ? "STAGE" : line.kind.toUpperCase()}: ${line.text}${seconds}`
  })
  return [`(${lines.length} linhas de evento, exit ${exit ?? "desconhecido"})`, ...body].join("\n")
}

/**
 * Whether the text is worth folding into the compact feed at all. A short normal command that happens to
 * print an "error" line must keep its real output and exit notice; only Makai build markers (stage, step,
 * explicit exit) or a long run opt into the summary.
 */
export function looksLikeBuildLog(text: string, limit = SUMMARY_LINES): boolean {
  const lines = text.replace(/\r\n?/g, "\n").split("\n")
  if (lines.length > limit) return true
  return lines.some((line) => {
    const classified = classifyBuildLine(line)
    return (
      classified !== undefined &&
      (classified.kind === "stage" || classified.kind === "step" || classified.kind === "exit")
    )
  })
}

export type BuildProgress = {
  /** Feed the next chunk of output; returns the new interesting lines, in order. */
  readonly push: (chunk: string) => readonly BuildLine[]
  /** Anything not yet followed by a newline; call flush at the end of the stream. */
  readonly pending: () => string
  /** Classifies the last partial line and clears it. */
  readonly flush: () => readonly BuildLine[]
  /** The exit code seen so far, if the stream printed one. */
  readonly exitCode: () => number | undefined
}

/**
 * A stateful line splitter over the incremental output. State is only the unterminated tail and the
 * last exit code, so it is cheap to keep per shell while a run is in progress.
 */
export function createBuildProgress(): BuildProgress {
  let tail = ""
  let exit: number | undefined

  const take = (chunk: string): readonly BuildLine[] => {
    const lines: BuildLine[] = []
    for (const raw of chunk.split("\n")) {
      const line = classifyBuildLine(raw)
      if (!line) continue
      if (line.kind === "exit") exit = line.exit
      lines.push(line)
    }
    return lines
  }

  return {
    push(chunk) {
      const text = tail + chunk
      const cut = text.lastIndexOf("\n")
      if (cut === -1) {
        tail = text
        return []
      }
      tail = text.slice(cut + 1)
      return take(text.slice(0, cut))
    },
    pending: () => tail,
    flush() {
      const line = classifyBuildLine(tail)
      tail = ""
      if (line?.kind === "exit") exit = line.exit
      return line ? [line] : []
    },
    exitCode: () => exit,
  }
}
