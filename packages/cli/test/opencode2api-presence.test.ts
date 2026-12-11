import { describe, expect, test } from "bun:test"
import { OPENCODE2API_IDLE_MS, PresenceRegistry, PresenceSweeper } from "../src/opencode2api-presence"

function clock(start = 1_000_000) {
  let now = start
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms
    },
  }
}

describe("OpenCode2API presence", () => {
  test("a fresh conversation is not active until touched", () => {
    const presence = new PresenceRegistry()
    expect(presence.isActive("ses_a")).toBe(false)
    presence.touch("ses_a")
    expect(presence.isActive("ses_a")).toBe(true)
  })

  test("stays active until the idle window elapses, defaulting to three minutes", () => {
    const time = clock()
    const presence = new PresenceRegistry({ now: time.now })
    expect(presence.idleMs).toBe(OPENCODE2API_IDLE_MS)
    presence.touch("ses_a")

    time.advance(OPENCODE2API_IDLE_MS - 1)
    expect(presence.isActive("ses_a")).toBe(true)

    time.advance(1)
    expect(presence.isActive("ses_a")).toBe(false)
  })

  test("a touch renews the window and remaining reports time until idle", () => {
    const time = clock()
    const presence = new PresenceRegistry({ idleMs: 60_000, now: time.now })
    presence.touch("ses_a")
    time.advance(30_000)
    presence.touch("ses_a")
    expect(presence.remaining("ses_a")).toBe(60_000)
    time.advance(59_999)
    expect(presence.remaining("ses_a")).toBe(1)
  })

  test("sweep drops only expired conversations and never touches the gateway", () => {
    const time = clock()
    const presence = new PresenceRegistry({ idleMs: 10_000, now: time.now })
    presence.touch("old")
    time.advance(5_000)
    presence.touch("fresh")
    time.advance(6_000)

    expect(presence.sweep()).toBe(1)
    expect(presence.active()).toEqual(["fresh"])
    expect(presence.lastSeenAt("fresh")).toBe(1_005_000)
    expect(presence.lastSeenAt("old")).toBeUndefined()
  })

  test("forget removes a conversation without affecting others", () => {
    const presence = new PresenceRegistry()
    presence.touch("ses_a")
    presence.touch("ses_b")
    presence.forget("ses_a")
    expect(presence.isActive("ses_a")).toBe(false)
    expect(presence.isActive("ses_b")).toBe(true)
    expect(presence.size()).toBe(1)
  })

  test("expiry notifies listeners once with the last-seen timestamp", () => {
    const time = clock()
    const presence = new PresenceRegistry({ idleMs: 10_000, now: time.now })
    const events: Array<{ sessionID: string; lastSeenAt: number }> = []
    presence.onExpire((event) => events.push(event))
    presence.touch("ses_a")
    time.advance(10_000)

    expect(presence.sweep()).toBe(1)
    expect(events).toEqual([{ sessionID: "ses_a", lastSeenAt: 1_000_000 }])
    expect(presence.sweep()).toBe(0)
    expect(events.length).toBe(1)
  })

  test("the sweeper runs a real timer, ticks, and stops cleanly", () => {
    const time = clock()
    const presence = new PresenceRegistry({ idleMs: 10_000, now: time.now })
    const sweeper = new PresenceSweeper(presence, { intervalMs: 60_000 })
    expect(sweeper.running).toBe(false)

    sweeper.start()
    expect(sweeper.running).toBe(true)
    sweeper.start()
    expect(sweeper.running).toBe(true)

    presence.touch("ses_a")
    time.advance(10_000)
    expect(sweeper.tick()).toBe(1)
    expect(presence.size()).toBe(0)

    sweeper.stop()
    expect(sweeper.running).toBe(false)
  })
})
