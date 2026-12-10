import type { Accessor } from "solid-js"
import { createSimpleContext } from "@opencode/ui/context"
import { ServerConnection } from "./registry"
import type { ServerHealth } from "./health-machine"
import type { ServerCtx } from "./runtime"

// The server context lives apart from `runtime` and `current` so `client` can read it without importing `current`,
// which imports `runtime`: that edge closed the `runtime -> client -> current -> runtime` cycle at module load.
export const serverContext = createSimpleContext({
  name: "Server",
  init: (props: { conn: ServerConnection.Any; ctx: ServerCtx; health: Accessor<ServerHealth | undefined> }) => {
    const conn = props.conn
    const key = ServerConnection.key(conn)

    return {
      conn,
      key,
      get isLocal() {
        return props.ctx.isLocal
      },
      ctx: props.ctx,
      get health() {
        return props.health()
      },
    }
  },
})
