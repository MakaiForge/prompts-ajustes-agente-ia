import {
  Show,
  createEffect,
  createSignal,
  startTransition,
  Suspense,
  onCleanup,
  onMount,
  type ParentProps,
} from "solid-js"
import { createStore } from "solid-js/store"
import { createMediaQuery } from "@solid-primitives/media"
import { ResizeHandle } from "@opencode/ui/resize-handle"
import { useDialog } from "@opencode/ui/context/dialog"
import { prefersReducedMotion } from "@opencode/ui/motion"
import { Titlebar } from "@/shell/titlebar/titlebar"
import { usePlatform } from "@/runtime/platform/platform"
import { ToastRegion } from "@/shell/notifications/toast"
import { createTipToasts } from "@/tips/model"
import { useDeepLinks } from "@/shell/deep-links/deep-links"
import { UploadToastHost } from "@/composer/attachments/uploads"
import { useSettingsSurface } from "@/settings/surface"
import { useSettings } from "@/settings/model"
import { PluginServerCover } from "@/runtime/plugin/server-shell"
import { PluginSlot } from "@/runtime/plugin/render"
import { COMMAND_SEARCH_ID, useCommand } from "@/shell/commands/command"
import { useLanguage } from "@/runtime/i18n/language"
import { useGlobal } from "@/runtime/server/runtime"
import { useServers } from "@/runtime/server/registry"
import { useTabs } from "@/shell/tabs/tabs"
import { DialogMakaiWelcome } from "@/shell/makai-onboarding"
import { initWallpaper, installWallpaperShortcut, wallpaper, wallpaperAnimation } from "@/shell/wallpaper"
import { playWallpaperAnimation } from "@/shell/wallpaper-player"
import { initAccent } from "@/shell/accent"
import { initTextColors } from "@/shell/text-colors"
import { Particles } from "@/shell/particles"
import { MegaManOverlay } from "@/shell/megaman/megaman"
import { SonicOverlay } from "@/shell/greenhill/sonic"
import { useTheme } from "@opencode/ui/theme/context"
import { MakaiStatusBar } from "@/shell/makai-status-bar"
import {
  CollapsedSidebarToggle,
  collapsedSidebarToggleEnd,
  measureSidebarToggles,
  paintCollapsedSlots,
} from "@/shell/sidebar-toggle"
import { createPanelMotion, guardClosingFocus, panelOpacity, setPanelResizing } from "@/shell/panel-motion"
import { createSidebarPeek } from "@/shell/sidebar-peek"
import { windowDragEnabled } from "@/session/header/drag-area"

type SidebarPose = { closed: number; peek: number | undefined }

export const sidebarToggleCommand = { id: "sidebar.toggle", keybind: "mod+shift+b" }

export default function Layout(props: ParentProps) {
  const platform = usePlatform()
  const settings = useSettingsSurface()
  const preferences = useSettings()
  const command = useCommand()
  const language = useLanguage()
  const dialog = useDialog()
  const global = useGlobal()
  const servers = useServers()
  const tabs = useTabs()
  const mobile = createMediaQuery("(max-width: 767px)")

  createTipToasts()

  useDeepLinks()

  onMount(() => {
    try {
      const key = "makai.welcome.v1"
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, "1")
      dialog.show(() => <DialogMakaiWelcome />)
    } catch {}
  })

  onMount(() => {
    if (platform.platform === "desktop") {
      void initWallpaper(platform)
      onCleanup(installWallpaperShortcut(platform))
    }
    initAccent()
    initTextColors()
  })

  const [state, setState] = createStore<{
    tabsWidth: number
    tabsMount: HTMLElement | undefined
    tabsAside: HTMLElement | undefined
    tabsPanel: HTMLElement | undefined
  }>({
    tabsWidth: 240,
    tabsMount: undefined,
    tabsAside: undefined,
    tabsPanel: undefined,
  })

  const verticalTabs = () => preferences.appearance.tabLayout() !== "horizontal" && !mobile()

  const organizedSidebar = () =>
    preferences.appearance.tabLayout() === "vertical" && preferences.general.sidebarOrganize() !== "list"

  const toggleSidebar = () => preferences.appearance.setSidebarOpen(!preferences.appearance.sidebarOpen())

  // How far closed the docked sidebar is, and how far in its peek has it, undefined while it isn't peeking.
  const sidebar: SidebarPose = {
    closed: preferences.appearance.sidebarOpen() ? 0 : 1,
    peek: undefined,
  }

  let peekSurface: HTMLDivElement | undefined
  let peekAction: HTMLElement | null | undefined

  // The docked sidebar and its peek are one sidebar, shown as far in as whichever has it further.
  const sidebarHidden = () => (sidebar.peek === undefined ? sidebar.closed : Math.min(sidebar.closed, 1 - sidebar.peek))

  // A peek slides the contents in its own box, where docking slides them by sizing the aside. Reduced motion fades
  // them in place instead.
  const paintSidebarContents = () => {
    const mount = state.tabsMount

    if (!mount) return
    const peeking = sidebar.peek !== undefined
    const hidden = sidebarHidden()
    const fade = peeking && prefersReducedMotion()
    const rtl = document.documentElement.dir === "rtl"
    const shift = peeking && !fade && hidden > 0 ? `translateX(${(rtl ? 100 : -100) * hidden}%)` : ""
    const opacity = fade ? (hidden === 0 ? "" : `${1 - hidden}`) : panelOpacity(hidden)
    mount.style.opacity = opacity
    mount.style.transform = shift

    if (peekSurface) {
      // Lifted while it floats, and settling as a dock lands. It fades with the contents, so its hairline and shadow,
      // which reach past its end edge, leave with them rather than lingering at the window's edge.
      peekSurface.style.opacity = peeking ? `${sidebar.closed * Number(opacity || 1)}` : ""
      peekSurface.style.transform = shift
    }

    // Step the header action past the floating toggle until a dock carries the toggle to the header's end.
    if (peeking && peekAction === undefined)
      peekAction = mount.querySelector<HTMLElement>('[data-slot="sidebar-header"][data-has-action] > :first-child')

    if (peekAction)
      peekAction.style.transform = peeking
        ? `translateX(calc(${(rtl ? -1 : 1) * sidebar.closed} * (${collapsedSidebarToggleEnd}px - var(--sidebar-inset-start))))`
        : ""

    if (!peeking) peekAction = undefined
  }

  const sidebarMotion = createPanelMotion({
    open: preferences.appearance.sidebarOpen,
    // The aside's real width moves main's edge with the sidebar's; its contents keep their width, pinned to that edge.
    paint: (closed) => {
      sidebar.closed = closed
      const aside = state.tabsAside

      if (aside) aside.style.width = `${state.tabsWidth * (1 - closed)}px`

      // Dims the contents, background included, as they leave and brightens them as they arrive.
      paintSidebarContents()
      paintCollapsedSlots(closed)
    },
    // The contents slide by their own width, which a peek widens past the docked sidebar's.
    measure: () => measureSidebarToggles((state.tabsMount?.offsetWidth ?? state.tabsWidth) * sidebarHidden()),
    // A dock from a peek already shows the sidebar, so reduced motion has nothing to fade in.
    element: () => (peek.handedOff() ? undefined : state.tabsPanel),
    distance: () => state.tabsWidth,
  })

  const peek = createSidebarPeek({
    enabled: verticalTabs,
    available: () => verticalTabs() && !preferences.appearance.sidebarOpen() && !sidebarMotion.present(),
    open: preferences.appearance.sidebarOpen,
    aside: () => state.tabsAside,
    panel: () => state.tabsPanel,
    paint: (shown) => {
      sidebar.peek = shown
      paintSidebarContents()
    },
    whenDocked: sidebarMotion.whenSettled,
  })

  guardClosingFocus({
    root: () => state.tabsAside,
    closing: () => !preferences.appearance.sidebarOpen() && sidebarMotion.present(),
    // The toggle that reopens the sidebar, outside it.
    target: () =>
      [...document.querySelectorAll<HTMLElement>('button[aria-controls="vertical-tabs-sidebar"]')].find(
        (button) => !state.tabsAside?.contains(button),
      ),
  })

  command.register("sidebar", () =>
    verticalTabs()
      ? [
          {
            ...sidebarToggleCommand,
            title: language.t("command.sidebar.toggle"),
            category: language.t("command.category.view"),
            onSelect: toggleSidebar,
          },
        ]
      : [],
  )
  // Every surface has a palette: routes with their own register under the same key, and the newest wins.
  command.register("palette", () => [
    {
      id: "command.palette",
      title: language.t("command.palette"),
      hidden: true,
      onSelect: async () => {
        const conn = servers.visible.find((item) => servers.current(item)) ?? servers.visible[0]

        if (!conn) return
        const { HomeCommandPalette } = await import("@/home/start/command-palette")
        void dialog.show(() => (
          <HomeCommandPalette
            server={conn}
            onSelectSession={(entry) => {
              if (!entry.sessionID || !entry.directory || !entry.server) return
              const sessionID = entry.sessionID
              const server = entry.server
              global.serverCtx(server)?.projects.touch(entry.project?.worktree ?? entry.directory)
              void startTransition(() => {
                tabs.select(tabs.addSessionTab({ server, sessionId: sessionID }))
              })
            }}
          />
        ))
      },
    },
  ])
  command.register("megaman", () => [
    {
      id: "megaman.toggle",
      title: "Mega Man X",
      description: "Um mini-jogo: controle o X, carregue o buster e espalhe as letras da tela.",
      keywords: "megaman mega man x mascote jogo buster overlay",
      category: language.t("command.category.view"),
      keybind: "mod+shift+m",
      slash: "megaman",
      slashArguments: true,
      onSelect: () => {
        setMegaman((value) => !value)
      },
    },
  ])
  command.register("sonic", () => [
    {
      id: "sonic.toggle",
      title: "Green Hill Zone",
      description: "Um mini-jogo: corra e pule pela GHZ1 como o Sonic, por cima da interface.",
      keywords: "sonic green hill zone jogo mascote overlay",
      category: language.t("command.category.view"),
      keybind: "mod+shift+s",
      // Wins over session.archive (which also binds mod+shift+s): a command with
      // a \`when\` is ranked ahead of one without it.
      when: () => !sonic(),
      slash: "sonic",
      slashArguments: true,
      onSelect: () => {
        setSonic((value) => !value)
      },
    },
  ])
  command.register("commands", () => [
    {
      id: COMMAND_SEARCH_ID,
      title: language.t("command.commands.search"),
      category: language.t("command.category.view"),
      onSelect: async () => {
        const { DialogCommandSearch } = await import("@/shell/commands/command-search")
        void dialog.show(() => <DialogCommandSearch />)
      },
    },
  ])
  const [megaman, setMegaman] = createSignal(false)
  const [sonic, setSonic] = createSignal(false)
  const theme = useTheme()

  // A theme switch rewrites the accent variables; re-apply the user's accent and text colors on top of the new theme.
  createEffect(() => {
    theme.themeId()
    initAccent()
    initTextColors()
  })

  // The theme's extra effects scale with the user's intensity setting: 0 is sober, 100 is full glow.
  createEffect(() => {
    document.documentElement.style.setProperty("--makai-effects", String(preferences.appearance.effectIntensity() / 100))
  })
  const particles = () => {
    const id = theme.themeId()
    if (id === "makai-matrix") return "matrix" as const
    if (id === "makai-sakura") return "sakura" as const
    if (id === "makai-starry") return "starfield" as const
    if (id === "makai-meteor") return "meteor" as const
    if (id === "makai-clouds") return "clouds" as const
    return undefined
  }

  const bottomTitlebar = () => mobile() && preferences.general.mobileTitlebarPosition() === "bottom"
  const dragInset = () => windowDragEnabled(platform) && !mobile()

  return (
    <div
      class="relative flex-1 min-h-0 min-w-0 flex flex-col select-none [&_input]:select-text [&_textarea]:select-text [&_[contenteditable]]:select-text"
      classList={{
        // The animated canvas needs a solid base under it; without one the window shows through and
        // flickers as the rotation swaps between animated and still photos. With no photo at all, the
        // base is the theme's own background.
        "bg-v2-background-bg-deep": !wallpaper(),
        // The still photo is a CSS background; the animated one is drawn on the canvas below. The
        // class also carries the stacking context that keeps both under the interface.
        "makai-wallpaper": !!wallpaper(),
      }}
      data-makai-particles={particles()}
      style={{
        ...(wallpaper() && !wallpaperAnimation() ? { "--makai-wallpaper-image": `url("${wallpaper()}")` } : {}),
        // Mobile panels only need clearance for their outer border.
        "--shell-inline-inset": mobile() ? "1px" : "8px",
        "--session-header-inset-end": verticalTabs() ? "10px" : "12px",
        "--sidebar-inset-start": "11px",
        "--sidebar-inset-end": "3px",
        "--sidebar-divider-bleed":
          preferences.appearance.tabLayout() === "inbox" || organizedSidebar() ? "var(--shell-inline-inset)" : "0px",
        // A bottom mobile titlebar leaves main's top edge to the safe area. Native Windows chrome supplies the gap;
        // retain outer-outline clearance.
        "--shell-top-inset": bottomTitlebar()
          ? "0px"
          : platform.platform === "desktop" && platform.os === "windows"
            ? "1px"
            : "8px",
        "--shell-bottom-inset": bottomTitlebar()
          ? "8px"
          : "max(0px, calc(8px - var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))))",
      }}
    >
      <Show when={particles()}>
        {(kind) => (
          <Particles
            kind={kind()}
            count={Math.round(preferences.appearance.particleDensity() * (0.35 + 0.65 * (preferences.appearance.effectIntensity() / 100)))}
          />
        )}
      </Show>
      {/* An animated wallpaper is drawn here, scaled to the window, instead of as a CSS background:
          a huge animation would otherwise decode at full resolution and freeze the interface. */}
      <canvas
        data-slot="wallpaper-canvas"
        aria-hidden="true"
        // z-[-2]: under the particles (z -1) and the transition layer, over the still photo. Without it
        // the animated photo covered the Matrix rain.
        class="pointer-events-none absolute inset-0 h-full w-full z-[-2]"
        classList={{ hidden: !wallpaperAnimation() }}
        ref={(canvas) => {
          // Restart for every new photo: the ref alone only runs once, so a rotation would keep
          // playing the first animation forever.
          createEffect(() => {
            const animation = wallpaperAnimation()
            if (!animation) return
            const player = playWallpaperAnimation(animation.data, animation.name, canvas)
            onCleanup(() => player?.stop())
            // Console aid while checking the animation: makaiWallpaperStats() reads these counters.
            if (player) (window as unknown as { makaiWallpaperStats?: () => unknown }).makaiWallpaperStats = player.stats
          })
        }}
      />
      <Titlebar verticalTabs={verticalTabs() ? { mount: state.tabsMount } : undefined} />
      <div class="relative flex flex-1 min-h-0 min-w-0 flex-row">
        {/* The empty inset above the panels moves the window, as the titlebar does. */}
        <Show when={dragInset()}>
          <div
            data-slot="shell-drag-inset"
            aria-hidden="true"
            class="absolute inset-x-0 top-0 h-[var(--shell-top-inset,8px)]"
            data-tauri-drag-region
          />
        </Show>
        <Show when={verticalTabs()}>
          <aside
            id="vertical-tabs-sidebar"
            data-slot="vertical-tabs-sidebar"
            data-focus-scope
            data-state={preferences.appearance.sidebarOpen() ? "open" : "closed"}
            data-peek={peek.shown() ? "" : undefined}
            style={{
              "--sidebar-peek-width": peek.shown()
                ? `calc(${state.tabsWidth}px + var(--shell-inline-inset, 8px))`
                : `${state.tabsWidth}px`,
            }}
            ref={(element) => setState("tabsAside", element)}
            class="relative z-10 h-full min-h-0 shrink-0"
          >
            {/* Skipped rather than display: none or inert, so neither direction restyles the sidebar's contents and
                  a reopen reuses their layout. */}
            <div
              ref={(element) => setState("tabsPanel", element)}
              data-slot="vertical-tabs-panel"
              data-floating-overlay={peek.shown() ? "" : undefined}
              class="absolute inset-0 overflow-clip [contain:layout_style_paint] [overflow-clip-margin:var(--sidebar-divider-bleed,0px)]"
              classList={{
                "z-20": organizedSidebar(),
                "[content-visibility:hidden]": !sidebarMotion.present() && !peek.shown(),
              }}
            >
              {/* Under a peek's contents, so they dim over the sidebar's own background, as when docking, rather than
                  showing the content beneath through them. */}
              <div
                ref={peekSurface}
                data-slot="vertical-tabs-peek-surface"
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 end-0 bg-v2-background-bg-deep shadow-[var(--v2-elevation-floating)]"
                style={{ width: "var(--sidebar-peek-width)" }}
              />
              <div
                ref={(element) => setState("tabsMount", element)}
                data-slot="vertical-tabs-mount"
                class="absolute inset-y-0 end-0 contain-strict [overflow-clip-margin:var(--sidebar-divider-bleed,0px)] will-change-[opacity] flex min-h-0 flex-col bg-v2-background-bg-deep ps-[var(--sidebar-inset-start)] pe-[var(--sidebar-inset-end)] pb-[var(--shell-bottom-inset,8px)] pt-[var(--shell-top-inset,8px)]"
                style={{
                  width: "var(--sidebar-peek-width)",
                  "padding-bottom": "max(10px, var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))",
                }}
              />
            </div>
            {/* Takes the pointer while the sidebar closes, without restyling its contents. */}
            <div
              class="absolute inset-0 z-20"
              classList={{ hidden: preferences.appearance.sidebarOpen() || !sidebarMotion.present() }}
            />
            <Show when={preferences.appearance.sidebarOpen()}>
              <ResizeHandle
                direction="horizontal"
                size={state.tabsWidth}
                min={136}
                max={640}
                onResize={(width) => setState("tabsWidth", width)}
                onDraggingChange={setPanelResizing}
              />
            </Show>
          </aside>
        </Show>
        {/* Size containment collapses percentage-height descendants in WebKit. */}
        <main
          class="flex-1 min-h-0 min-w-0 overflow-x-hidden flex flex-col items-start contain-content"
          style={{
            "padding-top": bottomTitlebar() ? "env(safe-area-inset-top, 0px)" : "0px",
            // A docked composer touch bar takes over the safe area.
            "padding-bottom":
              bottomTitlebar() || settings.active()
                ? "0px"
                : "var(--shell-safe-area-bottom, var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))",
            "--settings-bottom-inset": bottomTitlebar()
              ? "40px"
              : "var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <PluginServerCover>
            <Suspense>{props.children}</Suspense>
          </PluginServerCover>
        </main>
        <CollapsedSidebarToggle />
      </div>
      {/* On touch devices the active composer moves its actions here: the bottom edge, or the top of the keyboard.
          Last in order, so it stays below a bottom titlebar (also order-last, but earlier in the DOM). */}
      <div data-slot="composer-touch-bar-mount" class="order-last shrink-0" />
      <PluginSlot at="window.bottom" input={{}} />
      <Show when={megaman()}>
        <MegaManOverlay onExit={() => setMegaman(false)} />
      </Show>
      <Show when={sonic()}>
        <SonicOverlay onExit={() => setSonic(false)} />
      </Show>
      <MakaiStatusBar />
      <ToastRegion />
      <UploadToastHost />
    </div>
  )
}
