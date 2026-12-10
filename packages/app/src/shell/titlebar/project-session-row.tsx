import { createMemo, createSignal, onCleanup, onMount, Show, untrack, type JSX } from "solid-js"
import { useQueryClient } from "@tanstack/solid-query"
import type { SessionInfo } from "@opencode/client/promise"
import { ActivityRing } from "@opencode/ui/activity-ring"
import { Button } from "@opencode/ui/button"
import { useDialog, useDialogLayer } from "@opencode/ui/context/dialog"
import { Dialog, DialogBody, DialogFooter, DialogHeader, DialogTitleGroup } from "@opencode/ui/dialog"
import { Loader } from "@opencode/ui/loader"
import { Menu } from "@opencode/ui/menu"
import { TextInput } from "@opencode/ui/text-input"
import { useLanguage } from "@/runtime/i18n/language"
import { ServerConnection } from "@/runtime/server/registry"
import { useGlobal } from "@/runtime/server/runtime"
import { useSessionTabAvatarState } from "@/shell/layout/project-avatar-state"
import { formatDuration, summarizeBackgroundWork, type BackgroundWork } from "@/shell/layout/background-work"
import { Tooltip } from "@opencode/ui/tooltip"
import { errorMessage } from "@/shell/layout/helpers"
import { showToast } from "@/shell/notifications/toast"
import { sessionTreeIDs } from "@/session/requests/session-request-tree"
import { sessionLabel } from "@/session/title"
import { createSessionExporter } from "@/session/commands/export-session"
import { createSessionRenamer } from "@/session/commands/rename-session"
import { SessionCopyMenu } from "@/session/session-copy-menu"
import { SessionReadMenuItem } from "@/session/session-read-menu-item"
import { notifySessionTabsRemoved } from "./session-events"
import {
  createSessionRenameDialogState,
  selectSessionRenameDialogView,
  transitionSessionRenameDialog,
  type SessionRenameDialogEffect,
  type SessionRenameDialogEvent,
} from "./session-rename-dialog-machine"
import type { Project } from "@/runtime/server/types"
import { ProjectIcon } from "@/shell/layout/project-icon"
import { MutedIcon } from "./tab-nav"
import "./tab-nav.css"

export function ProjectSessionRow(props: {
  server: ServerConnection.Key
  session: SessionInfo
  openTab: boolean
  active: boolean
  /** A faint trailing label, such as the server a session belongs to. */
  label?: string
  /** Extra nesting steps of 14px, for subagent sessions and nested groups. */
  depth?: number
  /** Shows the project avatar in the leading slot, where no project header names it. */
  project?: Project
  /** Marks a session whose notifications are muted, in place of its unread dot. */
  muted?: boolean
  /** Menu items shown above the row's own. */
  menuItems?: () => JSX.Element
  onOpen: () => void
}) {
  const language = useLanguage()

  const global = useGlobal()

  const dialog = useDialog()

  const queryClient = useQueryClient()

  const connection = () => global.servers.list().find((conn) => ServerConnection.key(conn) === props.server)

  const ctx = () => global.serverCtx(props.server)

  const exporter = createSessionExporter()

  const rename = createSessionRenamer()

  const exportTarget = () => ({ server: props.server, sessionID: props.session.id })

  const status = useSessionTabAvatarState(
    () => props.server,
    () => props.session.id,
    () => true,
    () => props.session,
  )

  // A one-second clock, only while something runs, so "for how long" is live and nothing ticks when idle.
  const [now, setNow] = createSignal(Date.now())
  onMount(() => {
    const timer = setInterval(() => {
      if (status.loading()) setNow(Date.now())
    }, 1000)
    onCleanup(() => clearInterval(timer))
  })

  // Agents and background work of this session's family (subagents included), for the row and its pop-up.
  const work = createMemo<BackgroundWork>(() => {
    const current = ctx()
    if (!current) return { agents: 0, background: 0 }
    const data = current.data
    const family = [props.session.id, ...data.session.family(props.session.id)]
    const busy = family.filter((id) => data.session.status(id) === "running")
    const shells = data.shell
      .list()
      .filter((shell) => shell.status === "running")
      .map((shell) => ({ sessionID: shell.metadata.sessionID as string | undefined, started: shell.time.started }))
    const jobs = data.job
      .list(props.session.id)
      .flatMap((job) =>
        job.status === "running"
          ? [{ sessionID: job.sessionID as string, kind: job.kind as string, started: job.time.started }]
          : [],
      )
    return summarizeBackgroundWork({ family, busy, shells, jobs })
  })

  const elapsed = () => {
    const started = work().started
    return started !== undefined ? formatDuration(now() - started) : undefined
  }

  const details = () => (
    <div class="session-row-details">
      <div class="session-row-details__title" dir="auto">
        {sessionLabel(props.session)}
      </div>
      <Show
        when={work().agents > 0 || work().background > 0}
        fallback={<div class="session-row-details__idle">{language.t("sidebar.chat.detail.idle")}</div>}
      >
        <div class="session-row-details__line">
          <span class="session-row-details__brain" aria-hidden="true" />
          {language.t("sidebar.chat.detail.agents", { count: work().agents })}
        </div>
        <Show when={work().background > 0}>
          <div class="session-row-details__line">
            <span class="session-row-details__lamp" aria-hidden="true" />
            {language.t("sidebar.chat.detail.background", { count: work().background })}
          </div>
        </Show>
        <Show when={elapsed()}>
          {(value) => (
            <div class="session-row-details__time">
              {language.t("sidebar.chat.detail.runningFor", { time: value() })}
            </div>
          )}
        </Show>
      </Show>
    </div>
  )

  function DeleteDialog() {
    const confirm = () => {
      const current = ctx()

      const server = props.server

      dialog.close()

      if (!current) return

      const ids = sessionTreeIDs(current.data.session.list(), props.session.id)

      const conn = connection()

      queryClient.setQueryData<SessionInfo[]>(["home-sessions", conn], (sessions) =>
        sessions?.filter((session) => !ids.includes(session.id)),
      )
      void current.data.session
        .remove(props.session.id)
        .then(() => {
          notifySessionTabsRemoved({ server, directory: props.session.location.directory, sessionIDs: ids })
        })
        .catch((cause) => {
          showToast({
            title: language.t("session.delete.failed.title"),
            description: errorMessage(cause, language.t("session.delete.failed.title")),
          })
        })
        .finally(() => {
          void queryClient.invalidateQueries({ queryKey: ["home-sessions", conn], exact: true })
        })
    }

    return (
      <Dialog fit>
        <DialogHeader hideClose>
          <DialogTitleGroup
            title={language.t("session.delete.title")}
            description={language.t("session.delete.confirm", { name: sessionLabel(props.session) })}
          />
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" autofocus onClick={() => dialog.close()}>
            {language.t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={confirm}>
            {language.t("session.delete.button")}
          </Button>
        </DialogFooter>
      </Dialog>
    )
  }

  return (
    <Menu.Context modal={false}>
      <Tooltip placement="right" appearance="standard" class="session-row-tip" value={details()}>
        <Menu.Context.Trigger
          as="button"
          type="button"
          data-titlebar-tab-action
          data-running={status.loading() ? "" : undefined}
          data-state={props.active ? "pressed" : undefined}
          class="session-row relative flex h-7 w-full shrink-0 items-center gap-2 rounded-[6px] ps-8 pe-2 text-start text-[13px] leading-[var(--line-height-compact)] font-medium"
          classList={{ "text-v2-text-text-base": props.active, "text-v2-text-text-faint": !props.active }}
          aria-current={props.active ? "page" : undefined}
          aria-label={detailsLabel(props.session, work(), language)}
          style={props.depth ? { "padding-inline-start": `calc(2rem + ${props.depth * 14}px)` } : undefined}
          onClick={props.onOpen}
        >
          <Show when={status.loading()}>
            <span class="session-row__scan" aria-hidden="true" />
          </Show>
          <Show when={props.project && !props.openTab ? props.project : undefined}>
            {(project) => (
              <span class="absolute start-2 top-1/2 flex size-4 -translate-y-1/2 items-center justify-center">
                <ProjectIcon project={project()} />
              </span>
            )}
          </Show>
          <Show when={props.openTab}>
            <span
              role="img"
              aria-label={language.t("sidebar.organize.openTab")}
              title={language.t("sidebar.organize.openTab")}
              class="absolute start-2 top-1/2 flex size-4 -translate-y-1/2 items-center justify-center"
            >
              <span class="size-1 rounded-full bg-v2-icon-icon-faint" />
            </span>
          </Show>
          <span class="min-w-0 flex-1 truncate" dir="auto">
            {sessionLabel(props.session)}
          </span>
          <Show when={props.label}>
            {(label) => (
              <span class="max-w-[40%] shrink-0 truncate text-[11px] leading-[var(--line-height-compact)] text-v2-text-text-faint [font-weight:400]">
                {label()}
              </span>
            )}
          </Show>
          <span class="flex shrink-0 items-center justify-center gap-1">
            <Show when={work().background > 0}>
              <span
                class="session-row__background"
                title={language.t("sidebar.chat.detail.background", { count: work().background })}
              >
                <span class="session-row__lamp" aria-hidden="true" />
                <span class="session-row__count">{work().background}</span>
              </span>
            </Show>
            <span class="flex size-4 items-center justify-center">
              <Show
                when={status.loading()}
                fallback={
                  <Show when={!props.muted} fallback={<MutedIcon class="text-v2-icon-icon-faint" />}>
                    <Show when={status.unread() && !props.active}>
                      <span class="size-1.5 rounded-full bg-v2-text-text-base" />
                    </Show>
                  </Show>
                }
              >
                <Show when={work().agents > 1} fallback={<ActivityRing width={14} height={14} />}>
                  <span
                    class="session-row__brain"
                    title={language.t("sidebar.chat.detail.agents", { count: work().agents })}
                    aria-hidden="true"
                  />
                  <span class="session-row__count">{work().agents}</span>
                </Show>
              </Show>
            </span>
          </span>
        </Menu.Context.Trigger>
      </Tooltip>
      <Menu.Context.Portal>
        <Menu.Context.Content
          onCloseAutoFocus={(event) => {
            if (dialog.active) event.preventDefault()
          }}
        >
          <Show when={props.menuItems}>
            {(items) => (
              <>
                {items()()}
                <Menu.Separator />
              </>
            )}
          </Show>
          <Menu.Item
            disabled={!ctx()}
            onSelect={() =>
              dialog.show(() => (
                <RenameDialog
                  title={sessionLabel(props.session)}
                  onRename={(title) => rename(props.server, props.session, title)}
                />
              ))
            }
          >
            {language.t("common.rename")}
          </Menu.Item>
          <SessionReadMenuItem server={props.server} session={props.session} />
          <Menu.Separator />
          <SessionCopyMenu server={props.server} session={props.session} />
          <Menu.Item
            disabled={!ctx() || exporter.exporting(exportTarget())}
            onSelect={() => exporter.export(exportTarget())}
          >
            {language.t("common.export")}…
          </Menu.Item>
          <Menu.Separator />
          <Menu.Item disabled={!ctx()} onSelect={() => dialog.show(() => <DeleteDialog />)}>
            {language.t("common.delete")}…
          </Menu.Item>
        </Menu.Context.Content>
      </Menu.Context.Portal>
    </Menu.Context>
  )
}

// The row's accessible name: the chat title, then what it is doing, so a screen reader hears it without hover.
function detailsLabel(session: SessionInfo, work: BackgroundWork, language: ReturnType<typeof useLanguage>) {
  const parts = [sessionLabel(session)]
  if (work.agents > 0) parts.push(language.t("sidebar.chat.detail.agents", { count: work.agents }))
  if (work.background > 0) parts.push(language.t("sidebar.chat.detail.background", { count: work.background }))
  return parts.join(" · ")
}

export function RenameDialog(props: { title: string; onRename: (title: string) => Promise<void> }) {
  const language = useLanguage()

  const dialog = useDialog()

  const layer = useDialogLayer()

  const [renameState, setRenameState] = createSignal(createSessionRenameDialogState(props.title))

  const view = createMemo(() => selectSessionRenameDialogView(renameState()))

  const timers = new Map<number, ReturnType<typeof setTimeout>>()

  let input: HTMLInputElement | undefined

  const dispatch = (event: SessionRenameDialogEvent) =>
    untrack(() => {
      const previous = renameState()
      const next = transitionSessionRenameDialog(previous, event)

      if (next.state !== previous) setRenameState(next.state)
      next.effects.forEach((effect) => void Promise.try(() => run(effect)).catch(console.error))
    })

  const run = (effect: SessionRenameDialogEffect) => {
    if (effect.type === "input.select") return input?.select()

    // The input was disabled while saving; it is enabled again only once the update renders.
    if (effect.type === "input.focus")
      return queueMicrotask(() => {
        if (input?.isConnected && !input.disabled) input.focus()
      })

    if (effect.type === "timer.clear") {
      clearTimeout(timers.get(effect.attempt))
      timers.delete(effect.attempt)

      return
    }

    // By id: once this dialog is gone, or replaced through `show`, the close closes nothing else.
    if (effect.type === "dialog.close") return dialog.close(layer?.id)

    if (effect.type === "toast.failed") {
      const fallback = language.t("common.requestFailed")

      return showToast({ title: fallback, description: effect.error ? errorMessage(effect.error, fallback) : fallback })
    }

    timers.set(
      effect.attempt,
      setTimeout(() => dispatch({ type: "save.timed-out", attempt: effect.attempt }), effect.timeoutMs),
    )
    void Promise.try(() => props.onRename(effect.title)).then(
      () => dispatch({ type: "save.succeeded", attempt: effect.attempt, title: effect.title }),
      (error) => dispatch({ type: "save.failed", attempt: effect.attempt, error }),
    )
  }

  onCleanup(() => dispatch({ type: "disposed" }))

  return (
    <Dialog fit>
      <DialogHeader hideClose>
        <DialogTitleGroup title={language.t("command.session.rename")} />
      </DialogHeader>
      <form
        class="contents"
        onSubmit={(event) => {
          event.preventDefault()
          dispatch({ type: "submitted" })
        }}
      >
        <DialogBody class="px-4">
          <TextInput
            ref={(element) => (input = element)}
            appearance="large"
            class="!w-full self-stretch"
            aria-label={language.t("command.session.rename")}
            value={view().draft}
            disabled={view().inputDisabled}
            autofocus
            autocomplete="off"
            onFocus={() => dispatch({ type: "input.focused" })}
            onInput={(event) => dispatch({ type: "input.changed", value: event.currentTarget.value })}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" disabled={view().cancelDisabled} onClick={() => dispatch({ type: "cancelled" })}>
            {language.t("common.cancel")}
          </Button>
          <Button type="submit" variant={view().saving ? "loading" : "contrast"} disabled={!view().canSubmit}>
            <Show when={view().saving}>
              <Loader class="size-3.5 shrink-0" />
            </Show>
            {language.t("common.save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
