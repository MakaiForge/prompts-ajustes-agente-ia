import { describe, expect, test } from "bun:test"
import { formatDuration, summarizeBackgroundWork } from "./background-work"

const running = (sessionID: string, started?: number) => ({ sessionID, kind: "shell", started })

describe("summarizeBackgroundWork", () => {
  test("counts busy family sessions as agents, ignoring outside ones", () => {
    const work = summarizeBackgroundWork({
      family: ["root", "child"],
      busy: ["root", "child", "other"],
      shells: [],
      jobs: [],
    })
    expect(work.agents).toBe(2)
    expect(work.background).toBe(0)
    expect(work.started).toBeUndefined()
  })

  test("counts running shells and jobs of the family only", () => {
    const work = summarizeBackgroundWork({
      family: ["root", "child"],
      busy: ["root"],
      shells: [
        { sessionID: "child", started: 1000 },
        { sessionID: "stranger", started: 1 },
      ],
      jobs: [running("root", 900), running("stranger", 1)],
    })
    expect(work.agents).toBe(1)
    expect(work.background).toBe(2)
    expect(work.started).toBe(900)
  })

  test("a shell without an owning session still counts", () => {
    const work = summarizeBackgroundWork({ family: ["root"], busy: [], shells: [{ started: 5 }], jobs: [] })
    expect(work.background).toBe(1)
    expect(work.started).toBe(5)
  })

  test("an agent-only run takes its start from busyStarts", () => {
    const work = summarizeBackgroundWork({
      family: ["root"],
      busy: ["root"],
      shells: [],
      jobs: [],
      busyStarts: [undefined, 4000],
    })
    expect(work.agents).toBe(1)
    expect(work.background).toBe(0)
    expect(work.started).toBe(4000)
  })

  test("nothing running is empty", () => {
    expect(summarizeBackgroundWork({ family: ["root"], busy: [], shells: [], jobs: [] })).toEqual({
      agents: 0,
      background: 0,
      started: undefined,
    })
  })
})

describe("formatDuration", () => {
  test("seconds, minutes and hours", () => {
    expect(formatDuration(0)).toBe("0s")
    expect(formatDuration(42_000)).toBe("42s")
    expect(formatDuration(310_000)).toBe("5m 10s")
    expect(formatDuration(7_380_000)).toBe("2h 3m")
  })

  test("negative or non-finite clamps to zero", () => {
    expect(formatDuration(-5)).toBe("0s")
    expect(formatDuration(Number.NaN)).toBe("0s")
  })
})
