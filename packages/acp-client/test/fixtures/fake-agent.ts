import { agent, type Stream } from "@agentclientprotocol/sdk"
import { stdioStream } from "../../src/agent.js"

const app = agent({ name: "fake-acp" })
app.onRequest("initialize", () => ({
  protocolVersion: 1,
  agentCapabilities: {},
  agentInfo: { name: "fake-acp", version: "0.0.0" },
}))
app.onRequest("session/new", (ctx) => ({ sessionId: `ses_${ctx.params.cwd.length}` }))
app.onRequest("session/prompt", async (ctx) => {
  const update = (text: string) =>
    ctx.client.notify("session/update", {
      sessionId: ctx.params.sessionId,
      update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
    })
  await update("eco:")
  await update("ok")
  return { stopReason: "end_turn" }
})

const input = new ReadableStream<Uint8Array>({
  start(controller) {
    process.stdin.on("data", (chunk) => controller.enqueue(new Uint8Array(chunk as Buffer)))
    process.stdin.on("end", () => controller.close())
  },
})
const stream: Stream = stdioStream(Bun.stdout, input)
app.connect(stream)
