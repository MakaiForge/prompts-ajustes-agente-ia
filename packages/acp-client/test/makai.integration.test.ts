import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import path from "node:path"
import { start } from "../src/agent.js"
import type { AgentSpec } from "../src/registry.js"

/**
 * Finds a Makai binary without any machine-specific path: MAKAI_BIN first, then
 * PATH, then the checkout's own build output for this platform.
 */
function findMakai(): string | undefined {
  if (process.env.MAKAI_BIN) return process.env.MAKAI_BIN
  const onPath = Bun.which("makai")
  if (onPath) return onPath
  const exe = process.platform === "win32" ? "makai.exe" : "makai"
  const target = `${process.platform === "win32" ? "cli-windows-x64" : `cli-${process.platform === "darwin" ? "darwin" : "linux"}-${process.arch === "arm64" ? "arm64" : "x64"}`}`
  // packages/acp-client/test -> packages/acp-client -> packages -> repo root
  const candidate = path.resolve(import.meta.dir, "..", "..", "cli", "dist", target, "bin", exe)
  return existsSync(candidate) ? candidate : undefined
}

const bin = findMakai()
const fixture = path.join(import.meta.dir, "fixtures", "makai-agent.ts")
const spec: AgentSpec = { id: "makai", label: "Makai", command: [process.execPath, fixture] }
let session: Awaited<ReturnType<typeof start>> | undefined

afterAll(async () => {
  await session?.close()
})

describe.skipIf(!bin)("AcpAgent.start against the real Makai ACP agent", () => {
  test("handshake, new session and one prompt turn", async () => {
    process.env.MAKAI_BIN = bin
    session = await start(spec, { cwd: process.cwd() })
    const turn = await session.prompt("Responda apenas: oi")
    expect(turn.stopReason).toBeTruthy()
    expect(turn.text.length).toBeGreaterThanOrEqual(0)
  }, 180000)
})
