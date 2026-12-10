// Starts the Makai CLI itself in ACP mode, so the client is exercised against a real agent.
const makai = process.env.MAKAI_BIN
if (!makai) throw new Error("MAKAI_BIN is not set")
const child = Bun.spawn([makai, "acp"], {
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
  env: process.env,
})
await child.exited
