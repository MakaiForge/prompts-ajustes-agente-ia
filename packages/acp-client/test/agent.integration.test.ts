import { afterAll, describe, expect, test } from "bun:test"
import path from "node:path"
import { start } from "../src/agent.js"
import type { AgentSpec } from "../src/registry.js"

const fixture = path.join(import.meta.dir, "fixtures", "fake-agent.ts")
const spec: AgentSpec = { id: "fake", label: "Fake", command: [process.execPath, fixture] }
let session: Awaited<ReturnType<typeof start>> | undefined

afterAll(async () => {
  await session?.close()
})

describe("AcpAgent.start (integration with a fake ACP agent over stdio)", () => {
  test("opens a session and collects the streamed reply", async () => {
    session = await start(spec, { cwd: process.cwd() })
    const turn = await session.prompt("oi")
    expect(turn.text).toBe("eco:ok")
    expect(turn.stopReason).toBe("end_turn")
  }, 20000)
})
