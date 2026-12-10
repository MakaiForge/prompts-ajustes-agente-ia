// What a session row needs to show that work is going on: how many agents (sessions of the family that are busy,
// subagents included) and how many background jobs (shells, subagents, image/video/code-mode) are running, plus
// when the oldest of them started so the row can say for how long. Pure so it can be tested without a server.

export type BackgroundWorkInput = {
  /** Sessions in the family (the session itself and its descendants). */
  family: readonly string[]
  /** Ids of sessions that are busy right now. */
  busy: readonly string[]
  /** Running background shells, each with its owning session and start time. */
  shells: readonly { sessionID?: string; started?: number }[]
  /** Running jobs, each with its owning session, kind and start time. */
  jobs: readonly { sessionID: string; kind: string; started?: number }[]
  /** Start time of a busy session without a running shell/job, so an agent-only run still has an elapsed time. */
  busyStarts?: readonly (number | undefined)[]
}

export type BackgroundWork = {
  /** Busy sessions in the family: the chat itself running, plus any subagent. */
  agents: number
  /** Running background work: shells plus jobs. */
  background: number
  /** Start of the oldest running work, for "for how long"; undefined when idle. */
  started?: number
}

export function summarizeBackgroundWork(input: BackgroundWorkInput): BackgroundWork {
  const family = new Set(input.family)
  const busy = new Set(input.busy.filter((id) => family.has(id))).size
  // A caller that knows the family is working but cannot name the session still shows one agent, not zero.
  const agents = busy > 0 ? busy : input.busy.length > 0 && family.size > 0 ? 1 : 0
  const starts: number[] = []
  let background = 0
  for (const shell of input.shells) {
    if (shell.sessionID && !family.has(shell.sessionID)) continue
    background++
    if (shell.started !== undefined) starts.push(shell.started)
  }
  for (const job of input.jobs) {
    if (!family.has(job.sessionID)) continue
    background++
    if (job.started !== undefined) starts.push(job.started)
  }
  for (const started of input.busyStarts ?? []) if (started !== undefined) starts.push(started)
  return { agents, background, started: starts.length ? Math.min(...starts) : undefined }
}

/** A short duration for the pop-up: "42s", "5m 10s", "2h 3m". */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0s"
  const total = Math.floor(ms / 1000)
  const seconds = total % 60
  const minutes = Math.floor(total / 60) % 60
  const hours = Math.floor(total / 3600)
  if (hours) return hours + "h " + minutes + "m"
  if (minutes) return minutes + "m " + seconds + "s"
  return seconds + "s"
}
