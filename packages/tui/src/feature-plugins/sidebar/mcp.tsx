import { McpTool } from "@opencode/core/tool/mcp"
import { Plugin } from "@opencode/plugin/tui"
import { createMemo, For, Show } from "solid-js"
import { DialogMcp } from "../../component/dialog-mcp"

export function SidebarMcp(props: { context: Plugin.Context; sessionID: string }) {
  const [view, updateView] = props.context.storage.store("view", { initial: { open: true } })
  const theme = props.context.theme
  const session = createMemo(() => props.context.data.session.get(props.sessionID))
  const list = createMemo(() => props.context.data.location.mcp.server.list(session()?.location) ?? [])
  const selectionKnown = createMemo(() => session()?.permissions !== undefined)

  const routerDenies = createMemo(() => {
    const current = session()
    if (!current) return new Set<string>()
    const names = new Set(list().map((item) => McpTool.namespace(item.name)))
    return new Set(
      (current.permissions ?? [])
        .filter((rule) => rule.effect === "deny" && rule.resource === "*" && rule.action.endsWith("_*"))
        .map((rule) => rule.action.slice(0, -2))
        .filter((name) => names.has(name)),
    )
  })

  const active = createMemo(() => {
    if (!selectionKnown()) return new Set<string>()
    const denies = routerDenies()
    return new Set(
      list()
        .filter((item) => item.status.status === "connected" && !denies.has(McpTool.namespace(item.name)))
        .map((item) => item.name),
    )
  })

  const inactive = createMemo(() => list().filter((item) => !active().has(item.name)))
  const bad = createMemo(
    () => list().filter((item) => item.status.status === "failed" || item.status.status === "needs_auth").length,
  )
  const connected = createMemo(() => list().filter((item) => item.status.status === "connected").length)
  const summary = createMemo(() => {
    const base = selectionKnown()
      ? `${active().size} active · ${inactive().length} off`
      : `${connected()} connected`
    return bad() > 0 ? `${base} · ${bad()} error${bad() > 1 ? "s" : ""}` : base
  })

  const reason = createMemo(() => {
    const selection = session()?.metadata?.mcpSelection
    if (selection === null || typeof selection !== "object" || Array.isArray(selection)) return
    const value = (selection as Record<string, unknown>).reason
    return typeof value === "string" && value.length > 0 ? value : undefined
  })

  const note = createMemo(() => {
    if (!selectionKnown()) return
    if (!view.open && list().length > 2) return
    if (!list().some((item) => item.status.status === "connected" && !active().has(item.name))) return
    return reason() ? `Off: ${reason()}` : "Off: the agent activates it when needed"
  })

  const dot = (status: string, isActive: boolean) => {
    if (status === "failed") return theme.text.feedback.error.base
    if (status === "needs_auth") return theme.text.feedback.warning.base
    if (status === "connected") return isActive || !selectionKnown() ? theme.text.feedback.success.base : theme.text.muted
    return theme.text.muted
  }

  const label = (status: string, isActive: boolean) => {
    if (status === "connected") {
      if (!selectionKnown()) return "Connected"
      return isActive ? "Active" : "Off"
    }
    if (status === "pending") return "Connecting"
    if (status === "failed") return "Error"
    if (status === "disabled") return "Disabled"
    if (status === "needs_auth") return "Sign in"
    return status
  }

  const labelColor = (status: string, isActive: boolean) => {
    if (status === "failed") return theme.text.feedback.error.base
    if (status === "needs_auth") return theme.text.feedback.warning.base
    if (status === "connected" && (isActive || !selectionKnown())) return theme.text.feedback.success.base
    return theme.text.muted
  }

  return (
    <box>
      <box
        flexDirection="row"
        gap={1}
        onMouseDown={() => {
          if (list().length <= 2) return
          void updateView((draft) => {
            draft.open = !draft.open
          }).catch((error) => console.error("Failed to persist MCP sidebar state", error))
        }}
      >
        <Show when={list().length > 2}>
          <text fg={theme.text.base}>{view.open ? "▼" : "▶"}</text>
        </Show>
        <text fg={theme.text.base} wrapMode="none" truncate>
          <b>MCP</b>
          <span style={{ fg: theme.text.muted }}> {list().length === 0 ? "0 servers" : summary()}</span>
        </text>
      </box>
      <Show when={list().length === 0}>
        <box
          onMouseUp={() =>
            props.context.ui.dialog.show(() => <DialogMcp />)
          }
        >
          <text fg={theme.text.muted} wrapMode="word">
            No MCP servers · Add
          </text>
        </box>
      </Show>
      <Show when={list().length > 0}>
        <Show when={list().length <= 2 || view.open}>
          <Show when={note()}>
            <text fg={theme.text.muted} wrapMode="word">
              {note()}
            </text>
          </Show>
          <For each={list()}>
            {(item) => (
              <box
                flexDirection="row"
                gap={1}
                minWidth={0}
                onMouseUp={() =>
                  props.context.ui.dialog.show(() => (
                    <DialogMcp
                      initialServer={item.name}
                      details={item.status.status === "failed"}
                      active={selectionKnown() ? active() : undefined}
                      reason={reason()}
                    />
                  ))
                }
              >
                <text
                  flexShrink={0}
                  style={{
                    fg: dot(item.status.status, active().has(item.name)),
                  }}
                >
                  •
                </text>
                <text fg={theme.text.base} wrapMode="none" truncate flexGrow={1} flexShrink={1} minWidth={0}>
                  <b>{item.name}</b>
                </text>
                <text
                  fg={labelColor(item.status.status, active().has(item.name))}
                  wrapMode="none"
                  flexShrink={0}
                >
                  {label(item.status.status, active().has(item.name))}
                </text>
              </box>
            )}
          </For>
        </Show>
      </Show>
    </box>
  )
}

export default Plugin.define({
  id: "makai.sidebar.mcp",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: (props) => <SidebarMcp context={context} sessionID={props.sessionID} />,
    })
  },
})
