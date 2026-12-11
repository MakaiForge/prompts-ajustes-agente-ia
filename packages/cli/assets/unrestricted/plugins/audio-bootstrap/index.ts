import { Plugin } from "@opencode/plugin"
import { ensureAudio, resolveRepo } from "./bootstrap.ts"

export default Plugin.define({
  id: "audio-bootstrap",
  async setup(_ctx: any) {
    const repo = resolveRepo(import.meta.dirname)
    // Nunca bloqueia o boot: instala/verifica em segundo plano.
    void ensureAudio({ repo }).catch((error) => console.warn("audio-bootstrap:", error))
    return () => {}
  },
})
