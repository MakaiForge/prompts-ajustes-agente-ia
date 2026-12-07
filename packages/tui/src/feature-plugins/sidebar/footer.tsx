import { Plugin } from "@opencode/plugin/tui"
import { createMemo, Show } from "solid-js"
import { useTerminalDimensions } from "@opentui/solid"
import { FilePath } from "../../ui/file-path"
import { useWorkingDirectoryActions } from "../../ui/working-directory-actions"
import { usePromptMove } from "../../component/prompt/move"
import { hasConnectedProvider } from "../../util/connected-provider"
import { DialogHeader, DialogLayout } from "../../ui/dialog"
import { ProcessStat } from "../../component/devtools-stats"
import { DevToolsPanelState } from "../../context/devtools"
import { panelAccent } from "../../theme/panel-background"

export function SidebarOnboarding(props: { context: Plugin.Context; sessionID: string }) {
  const dimensions = useTerminalDimensions()
  const [onboarding, updateOnboarding] = props.context.storage.store("getting-started", {
    initial: { dismissed: false },
  })
  const session = createMemo(() => props.context.data.session.get(props.sessionID))
  const showOnboarding = createMemo(() => {
    if (dimensions().height < 22) return false
    const location = session()?.location ?? props.context.location
    const integrations = props.context.data.location.integration.list(location)
    const providers = props.context.data.location.provider.list(location)
    const models = props.context.data.location.model.list(location)
    if (!integrations || !providers || !models) return false
    return !onboarding.dismissed && !hasConnectedProvider({ integrations, providers, models })
  })

  return (
    <Show when={showOnboarding()}>
      <box
        id="sidebar.footer.getting-started"
        backgroundColor={props.context.theme.background.raised.high}
        paddingTop={1}
        paddingBottom={1}
        paddingLeft={2}
        paddingRight={2}
        flexDirection="row"
        gap={1}
      >
        <text flexShrink={0} fg={props.context.theme.text.base}>
          ⬖
        </text>
        <box flexGrow={1} gap={1}>
          <box flexDirection="row" justifyContent="space-between">
            <text fg={props.context.theme.text.base}>
              <b>Getting started</b>
            </text>
            <text
              id="sidebar.footer.getting-started.dismiss"
              fg={props.context.theme.text.muted}
              onMouseUp={() => {
                void updateOnboarding((draft) => {
                  draft.dismissed = true
                }).catch((error) => console.error("Failed to dismiss sidebar onboarding", error))
              }}
            >
              ✕
            </text>
          </box>
          <text fg={props.context.theme.text.muted}>Makai includes free models so you can start immediately.</text>
          <text fg={props.context.theme.text.muted}>
            Connect from 75+ providers to use other models, including Claude, GPT, Gemini etc
          </text>
          <box
            id="sidebar.footer.getting-started.connect"
            flexDirection="row"
            gap={1}
            justifyContent="space-between"
            onMouseUp={() => props.context.keymap.dispatch("provider.connect")}
          >
            <text fg={props.context.theme.text.base}>Connect provider</text>
            <text fg={props.context.theme.text.muted}>/connect</text>
          </box>
        </box>
      </box>
    </Show>
  )
}

function StatusDialog(props: { title: string; description: string; detail: string }) {
  return (
    <DialogLayout header={<DialogHeader title={props.title} description={props.description} />}>
      <text>{props.detail}</text>
    </DialogLayout>
  )
}

export function SidebarIntegrations(props: { context: Plugin.Context; sessionID: string }) {
  const theme = props.context.theme
  const computer = createMemo(() => {
    const servers = props.context.data.location?.mcp.server.list() ?? []
    const match = servers.find((server) => server.name.toLowerCase().includes("computer"))
    if (!match) return { text: "ausente", fg: theme.text.muted }
    if (match.status.status === "connected") return { text: "pronto", fg: theme.text.feedback.success.base }
    if (match.status.status === "pending") return { text: "iniciando", fg: theme.text.feedback.warning.base }
    if (match.status.status === "disabled") return { text: "desativado", fg: theme.text.muted }
    return { text: "falha", fg: theme.text.feedback.error.base }
  })

  const row = (label: string, hint: string, onClick: () => void, meta?: { text: string; fg: typeof theme.text.muted }) => (
    <box
      flexDirection="row"
      gap={1}
      justifyContent="space-between"
      backgroundColor="transparent"
      onMouseUp={onClick}
    >
      <box flexDirection="row" gap={1} minWidth={0} backgroundColor="transparent">
        <text fg={panelAccent("sidebar", theme.text.base)} wrapMode="none" truncate>
          {label}
        </text>
        {meta && (
          <text fg={meta.fg} wrapMode="none">
            {meta.text}
            {" · agente"}
          </text>
        )}
      </box>
      <text fg={theme.text.muted} wrapMode="none" flexShrink={0}>
        {hint}
      </text>
    </box>
  )

  return (
    <box gap={0} id="sidebar.footer.integrations" backgroundColor="transparent">
      <text fg={panelAccent("sidebar", theme.text.muted)}>
        <b>Integrações</b>
      </text>
      {row("Computer", "/computer", () =>
        props.context.ui.dialog.show(() => (
          <StatusDialog
            title="Computer"
            description="Integração com o computador"
            detail={`Computer ${computer().text} · agente/computer`}
          />
        )), computer())}
      {row("Rotinas", "/routines", () =>
        props.context.ui.dialog.show(() => (
          <StatusDialog title="Routines" description="Instruções permanentes agendadas" detail="Nenhuma rotina configurada." />
        )),
      )}
      {row("Auditoria", "/audit", () =>
        props.context.ui.dialog.show(() => (
          <StatusDialog title="Audit" description="Últimas decisões registradas" detail="Nenhum evento registrado." />
        )),
      )}
    </box>
  )
}

export function SidebarUiStats(props: { context: Plugin.Context }) {
  const theme = props.context.theme
  const samples = DevToolsPanelState.samples
  const runtime = DevToolsPanelState.runtime
  const statusColor = () => {
    if (runtime() === "high") return theme.text.feedback.error.base
    if (runtime() === "medium") return theme.text.feedback.warning.base
    return theme.text.feedback.success.base
  }
  const statusIcon = () => (runtime() === "high" ? "●" : runtime() === "medium" ? "⦿" : "○")

  return (
    <box backgroundColor="transparent">
      <box flexDirection="row" gap={1} justifyContent="space-between" backgroundColor="transparent">
        <text fg={statusColor()}>Status: {runtime()}</text>
        <box flexDirection="row" gap={1} backgroundColor="transparent" onMouseUp={() => props.context.ui.dialog.show(() => (
          <StatusDialog
            title="UI"
            description="Estado da interface"
            detail={`Status: ${runtime()} · Loop ${samples().at(-1)?.delay.toFixed(1) ?? "--"} ms`}
          />
        ))}>
          <text fg={statusColor()}>{statusIcon()}</text>
          <text fg={panelAccent("sidebar", theme.text.muted)}>UI</text>
        </box>
      </box>
      <ProcessStat
        theme={theme}
        label="Loop"
        values={samples().map((sample) => sample.delay)}
        unit=" ms"
        decimals={1}
        graphWidth={15}
      />
      <ProcessStat theme={theme} label="CPU" values={samples().map((sample) => sample.cpu)} unit="%" graphWidth={15} />
      <ProcessStat
        theme={theme}
        label="Memory"
        values={samples().map((sample) => sample.memory / 1024 / 1024)}
        unit=" MB"
        decimals={0}
        graphWidth={15}
      />
    </box>
  )
}

function SidebarFooter(props: { context: Plugin.Context; sessionID: string }) {
  const session = createMemo(() => props.context.data.session.get(props.sessionID))
  const move = usePromptMove({
    projectID: () => session()?.projectID,
    sessionID: () => props.sessionID,
  })
  const actions = useWorkingDirectoryActions({
    directory: () => props.context.location?.directory,
    onMove: () => void move.open(),
  })
  const directory = createMemo(() => {
    if (!props.context.location) return undefined
    const value = props.context.ui.format.path(props.context.location.directory)
    const branch = props.context.data.location.vcs.info(props.context.location)?.branch.current
    return branch ? `${value}:${branch}` : value
  })
  return (
    <box gap={1} backgroundColor="transparent">
      <SidebarIntegrations context={props.context} sessionID={props.sessionID} />
      <SidebarUiStats context={props.context} />
      <SidebarOnboarding context={props.context} sessionID={props.sessionID} />
      <Show when={directory()}>
        {(value) => (
          <box
            id="sidebar.footer.location"
            onMouseOver={actions.onMouseOver}
            onMouseOut={actions.onMouseOut}
            onMouseUp={actions.onMouseUp}
          >
            <FilePath
              value={value()}
              maxWidth={38}
              fg={actions.hovered() ? props.context.theme.text.base : props.context.theme.text.muted}
            />
          </box>
        )}
      </Show>
    </box>
  )
}

export default Plugin.define({
  id: "makai.sidebar.footer",
  setup(context) {
    // Append keeps the path open to additive plugin claims; an external
    // replace still takes the boundary over.
    context.ui.slot({
      append: "sidebar.footer",
      render: (props) => <SidebarFooter context={context} sessionID={props.sessionID} />,
    })
  },
})
