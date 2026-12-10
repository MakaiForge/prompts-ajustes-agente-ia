import { Show, useContext, type JSX, type ParentProps } from "solid-js"
import { ServerConnection } from "./registry"
import { useGlobal } from "./runtime"
import { serverContext } from "./server-context"

export const useServer = serverContext.use

/** The server context when a provider is above, undefined otherwise; lets a component degrade instead of crash. */
export const useServerOptional = () => useContext(serverContext.context)

// Keyed by controller: while the server rejects our credentials the children unmount and `signedOut` shows instead,
// and they mount again with the controller its new credentials start.
export function ServerProvider(props: ParentProps<{ conn: ServerConnection.Any; signedOut?: JSX.Element }>) {
  const global = useGlobal()
  const key = ServerConnection.key(props.conn)

  return (
    <Show
      when={global.serverCtx(key)}
      keyed
      fallback={<Show when={global.serverSignedOut(key)}>{props.signedOut}</Show>}
    >
      {(ctx) => (
        <serverContext.provider conn={props.conn} ctx={ctx} health={() => global.servers.health[key]}>
          {props.children}
        </serverContext.provider>
      )}
    </Show>
  )
}

export const useData = () => {
  const server = useServer()

  return server.ctx.data
}
