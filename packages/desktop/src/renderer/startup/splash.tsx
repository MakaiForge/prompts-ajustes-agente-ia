import { Splash } from "@opencode/ui/logo"
import { Wordmark } from "@opencode/ui/wordmark"
import type { BootStatus, Platform } from "@opencode/app/desktop"
import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import "./splash.css"

const COMPONENT_LABELS: Record<string, string> = {
  unrestricted: "Agentes e prompts",
  "opencode-defaults": "Configuração padrão",
  scripts: "Scripts",
  opencode2api: "Gateway OpenCode2API",
  ffmpeg: "Áudio (ffmpeg)",
}

type BootCheck = { label: string; ok: boolean; pending?: boolean }

export function LoadingSplash(props: {
  deep: boolean
  firstLaunch: boolean
  platform: Platform
  drawingPaused: boolean
  onDrawStart: () => void
  onDrawEnd: () => void
}) {
  const [boot, setBoot] = createSignal<BootStatus>()

  onMount(() => {
    const read = () =>
      props.platform
        .bootstrapStatus?.()
        ?.then(setBoot)
        .catch(() => {})
    void read()
    const timer = setInterval(read, 800)
    onCleanup(() => clearInterval(timer))
  })

  onMount(() => {
    if (!props.drawingPaused) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const start = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return
      props.onDrawStart()

      if (motion.matches) props.onDrawEnd()
    }

    window.addEventListener("focus", start)
    document.addEventListener("visibilitychange", start)
    motion.addEventListener("change", start)
    start()
    onCleanup(() => {
      window.removeEventListener("focus", start)
      document.removeEventListener("visibilitychange", start)
      motion.removeEventListener("change", start)
    })
  })

  const checks = (): BootCheck[] => {
    const status = boot()
    if (!status) return [{ label: "Lendo estado do sistema", ok: false, pending: true }]
    return [
      ...status.components.map((component) => ({
        label: COMPONENT_LABELS[component.id] ?? component.id,
        ok: component.ok,
      })),
      { label: "Binário do OpenCode2API", ok: status.files.opencode2apiBin },
      { label: "Configuração do OpenCode2API", ok: status.files.opencode2apiConfig },
      { label: "Conexão local", ok: status.files.opencode2apiConnection },
      { label: "Gateway respondendo", ok: status.gatewayRunning },
    ]
  }

  const summary = () => {
    const status = boot()
    if (!status) return "verificando..."
    if (status.allOk) return "tudo pronto"
    return status.components.length === 0 ? "inicializando componentes" : "verificando integridade"
  }

  const titlebarHeight = () => {
    const zoom = props.platform.webviewZoom?.() ?? 1

    if (props.platform.os === "macos") return `max(36px, ${36 / zoom}px)`

    if (props.platform.os === "windows")
      return `max(36px, env(titlebar-area-height, ${44 / Math.min(Math.max(zoom, 0.25), 1)}px))`

    return "36px"
  }

  return (
    <Show
      when={props.firstLaunch}
      fallback={
        <div
          data-component="startup-splash"
          class="h-dvh w-screen flex flex-col items-center justify-center"
          classList={{
            "bg-v2-background-bg-deep": props.deep,
            "bg-v2-background-bg-base": !props.deep,
          }}
        >
          <Splash class="w-16 h-20 opacity-50 animate-pulse" />
        </div>
      }
    >
      <div
        data-component="first-launch-splash"
        data-drawing={props.drawingPaused ? "pending" : "running"}
        aria-hidden="true"
        class="h-dvh w-screen"
        style={{
          // Match the default session's titlebar, panel insets, and wordmark position.
          "padding-block-start": `calc(${titlebarHeight()} + ${props.platform.os === "windows" ? 1 : 8}px)`,
          "padding-block-end": "8px",
          "padding-inline": "32px",
        }}
        onAnimationEnd={(event) => {
          if (event.animationName === "first-launch-wordmark-draw") props.onDrawEnd()
        }}
      >
        <div class="relative size-full">
          <div class="absolute inset-x-0 top-[25.375%]">
            <div class="mx-auto w-full max-w-[720px]">
              <Wordmark
                outline
                fade={false}
                muted={false}
                class="mx-auto block h-auto w-4/5 text-white/60 opacity-50"
              />
            </div>
          </div>
          <div class="makai-boot-panel-wrap">
            <div class="makai-boot-panel">
              <div class="makai-boot-head">
                <span class="makai-boot-title">Inicialização do Makai</span>
                <span class="makai-boot-summary">{summary()}</span>
              </div>
              <For each={checks()}>
                {(check) => (
                  <div class="makai-boot-check" data-ok={check.ok} data-pending={check.pending ?? false}>
                    <span class="makai-boot-dot" />
                    <span>{check.label}</span>
                    <Show when={!check.pending}>
                      <span class="makai-boot-state">{check.ok ? "ok" : "falhou"}</span>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </div>
        </div>
      </div>
    </Show>
  )
}
