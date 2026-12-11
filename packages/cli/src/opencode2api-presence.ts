// Local presence clock for the OpenCode2API gateway.
//
// A conversation is "active" for a short window after its last local request.
// The clock never talks to the gateway: presence is a local hint, not a
// heartbeat, so idle expiry must not send traffic, stop the gateway, or delete
// a session. Expiring only makes the conversation stop counting as active.

export const OPENCODE2API_IDLE_MS = 3 * 60 * 1000

export interface PresenceOptions {
  /** How long a conversation stays active after its last touch. Default 3 minutes. */
  idleMs?: number
  /** Injectable clock for tests. */
  now?: () => number
}

export interface PresenceExpiry {
  sessionID: string
  lastSeenAt: number
}

export class PresenceRegistry {
  private readonly seen = new Map<string, number>()
  private readonly listeners = new Set<(event: PresenceExpiry) => void>()
  private _idleMs: number
  private readonly now: () => number

  constructor(options: PresenceOptions = {}) {
    this._idleMs = options.idleMs ?? OPENCODE2API_IDLE_MS
    this.now = options.now ?? Date.now
  }

  get idleMs() {
    return this._idleMs
  }

  /** Updates the idle window. 0 disables expiry (presence stays until forgotten). */
  setIdleMs(ms: number) {
    if (!Number.isFinite(ms) || ms < 0) return
    this._idleMs = Math.floor(ms)
  }

  /** Records local activity for a conversation. Performs no I/O. */
  touch(sessionID: string) {
    if (!sessionID) return
    this.seen.set(sessionID, this.now())
  }

  /** Whether the conversation was active within the idle window. */
  isActive(sessionID: string) {
    const at = this.seen.get(sessionID)
    if (at === undefined) return false
    if (this._idleMs <= 0) return true
    return this.now() - at < this._idleMs
  }

  lastSeenAt(sessionID: string) {
    return this.seen.get(sessionID)
  }

  /** Milliseconds until the conversation goes idle, or 0 when it already has. */
  remaining(sessionID: string) {
    const at = this.seen.get(sessionID)
    if (at === undefined) return 0
    if (this._idleMs <= 0) return Number.POSITIVE_INFINITY
    return Math.max(0, this._idleMs - (this.now() - at))
  }

  forget(sessionID: string) {
    this.seen.delete(sessionID)
  }

  /**
   * Subscribes to idle expiry. Expiry is bookkeeping only: it never stops the
   * gateway, cancels a stream or deletes a session. Returns an unsubscribe.
   */
  onExpire(listener: (event: PresenceExpiry) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Drops expired entries; returns how many were removed and notifies listeners. */
  sweep() {
    if (this._idleMs <= 0) return 0
    const now = this.now()
    let removed = 0
    for (const [sessionID, at] of this.seen) {
      if (now - at >= this._idleMs) {
        this.seen.delete(sessionID)
        removed++
        for (const listener of this.listeners) {
          try {
            listener({ sessionID, lastSeenAt: at })
          } catch {}
        }
      }
    }
    return removed
  }

  active() {
    if (this._idleMs <= 0) return [...this.seen.keys()]
    const now = this.now()
    const result: string[] = []
    for (const [sessionID, at] of this.seen) {
      if (now - at < this._idleMs) result.push(sessionID)
    }
    return result
  }

  size() {
    return this.seen.size
  }
}

export interface SweeperOptions {
  /** How often to drop expired conversations. Default 30s. */
  intervalMs?: number
}

/** Runs `sweep()` on a timer. The interval is unref'd so it never pins a process. */
export class PresenceSweeper {
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(
    readonly registry: PresenceRegistry,
    readonly options: SweeperOptions = {},
  ) {}

  get running() {
    return this.timer !== undefined
  }

  start() {
    if (this.timer !== undefined) return this
    this.timer = setInterval(() => this.registry.sweep(), this.options.intervalMs ?? 30_000)
    this.timer.unref?.()
    return this
  }

  stop() {
    if (this.timer !== undefined) {
      clearInterval(this.timer)
      this.timer = undefined
    }
    return this
  }

  /** One manual cycle, useful for tests and shutdown. */
  tick() {
    return this.registry.sweep()
  }
}

function idleFromEnv() {
  const raw = process.env.MAKAICODE_OPENCODE2API_IDLE_MS
  if (!raw) return undefined
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function parseIdleTime(value: string) {
  const text = value.trim().toLowerCase()
  if (text === "off" || text === "disabled" || text === "0") return 0
  const m = text.match(/^(\d+)\s*(ms|s|m|h)?$/)
  if (!m) return undefined
  const n = Number(m[1])
  const unit = m[2] ?? "m"
  const ms = unit === "ms" ? n : unit === "s" ? n * 1000 : unit === "h" ? n * 3600_000 : n * 60_000
  return Number.isFinite(ms) && ms >= 0 ? ms : undefined
}

export function formatIdleTime(ms: number) {
  if (ms <= 0) return "off"
  if (ms % 3600_000 === 0) return `${ms / 3600_000}h`
  if (ms % 60_000 === 0) return `${ms / 60_000}m`
  if (ms % 1000 === 0) return `${ms / 1000}s`
  return `${ms}ms`
}

export const openCode2ApiPresence = new PresenceRegistry({ idleMs: idleFromEnv() ?? OPENCODE2API_IDLE_MS })

export const openCode2ApiPresenceSweeper = new PresenceSweeper(openCode2ApiPresence, {
  intervalMs: Number(process.env.MAKAICODE_OPENCODE2API_SWEEP_MS) > 0
    ? Number(process.env.MAKAICODE_OPENCODE2API_SWEEP_MS)
    : 30_000,
})

/** Starts the background idle clock. Safe to call repeatedly; performs no traffic. */
export function startOpenCode2ApiPresenceSweeper() {
  return openCode2ApiPresenceSweeper.start()
}

export function stopOpenCode2ApiPresenceSweeper() {
  return openCode2ApiPresenceSweeper.stop()
}

/** Local snapshot for `diagnose`/`status`: active conversations and countdown. */
export function openCode2ApiPresenceSnapshot() {
  return {
    idleMs: openCode2ApiPresence.idleMs,
    idle: formatIdleTime(openCode2ApiPresence.idleMs),
    active: openCode2ApiPresence.active(),
    tracked: openCode2ApiPresence.size(),
    sweeperRunning: openCode2ApiPresenceSweeper.running,
  }
}

