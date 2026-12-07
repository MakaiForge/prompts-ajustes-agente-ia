import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { ServerConnection, useServers } from "@/runtime/server/registry"
import { useGlobal } from "@/runtime/server/runtime"
import "./makai-status-bar.css"

type GatewayState = "checking" | "online" | "degraded" | "offline" | "unknown"

const STORAGE_KEY = "makai.gateway.health-url.v1"
const DEFAULT_HEALTH_URL = "http://127.0.0.1:8080/healthz"

function gatewayLabel(state: GatewayState) {
  if (state === "online") return "Gateway online"
  if (state === "degraded") return "Gateway respondeu com erro"
  if (state === "offline") return "Gateway indisponível"
  if (state === "checking") return "Verificando gateway"
  return "Gateway não verificado"
}

export function MakaiStatusBar() {
  const servers = useServers()
  const global = useGlobal()
    const [expanded, setExpanded] = createSignal(false)
  const [healthURL, setHealthURL] = createSignal(DEFAULT_HEALTH_URL)
  const [gateway, setGateway] = createSignal<GatewayState>("checking")
  const [gatewayDetail, setGatewayDetail] = createSignal("Aguardando primeira verificação")
  const [lastCheck, setLastCheck] = createSignal<string>()
  const [checking, setChecking] = createSignal(false)
  let timer: ReturnType<typeof setInterval> | undefined
  let controller: AbortController | undefined

  const fetcher = globalThis.fetch
  const connectedServers = () =>
    servers.visible.filter((conn) => global.servers.health[ServerConnection.key(conn)]?.type === "healthy").length
  const currentServers = () => servers.visible.length
  const currentHealth = (conn: ServerConnection.Any) => global.servers.health[ServerConnection.key(conn)]?.type ?? "checking"

  const probeGateway = async () => {
    if (checking()) return
    controller?.abort()
    controller = new AbortController()
    setChecking(true)
    setGateway("checking")
    const started = Date.now()
    const timeout = setTimeout(() => controller?.abort(), 4500)
    try {
      const response = await fetcher(healthURL(), {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json, text/plain, */*" },
      })
      const elapsed = Date.now() - started
      setLastCheck(new Date().toLocaleTimeString())
      if (response.ok) {
        setGateway("online")
        setGatewayDetail(`HTTP ${response.status} · ${elapsed} ms`)
      } else {
        setGateway("degraded")
        setGatewayDetail(`HTTP ${response.status} · endpoint respondeu, mas não confirmou saúde`)
      }
    } catch (error) {
      setLastCheck(new Date().toLocaleTimeString())
      // Browser CORS failures and connection refusals are intentionally not presented as a proven server outage.
      const message = error instanceof Error ? error.message : String(error)
      const blocked = /fetch|network|cors|failed to fetch/i.test(message)
      setGateway(blocked ? "unknown" : "offline")
      setGatewayDetail(blocked ? "Sem resposta verificável (CORS ou conexão recusada)" : message)
    } finally {
      clearTimeout(timeout)
      setChecking(false)
    }
  }

  onMount(() => {
    try {
      setHealthURL(localStorage.getItem(STORAGE_KEY) || DEFAULT_HEALTH_URL)
    } catch {}
    void probeGateway()
    timer = setInterval(() => void probeGateway(), 15_000)
  })
  onCleanup(() => {
    if (timer) clearInterval(timer)
    controller?.abort()
  })

  const saveEndpoint = (value: string) => {
    setHealthURL(value.trim())
    try {
      localStorage.setItem(STORAGE_KEY, value.trim())
    } catch {}
  }

  return (
    <section class="makai-status" aria-label="Status do Makai">
      <button
        class="makai-status__trigger"
        type="button"
        aria-expanded={expanded()}
        onClick={() => setExpanded((value) => !value)}
      >
        <span class={`makai-status__dot makai-status__dot--${gateway()}`} />
        <span class="makai-status__brand">MAKAI</span>
        <span class="makai-status__divider" />
        <span class="makai-status__summary">{gatewayLabel(gateway())}</span>
        <span class="makai-status__divider" />
        <span class="makai-status__summary">Makai {connectedServers()}/{currentServers()}</span>
        <span class="makai-status__chevron">{expanded() ? "⌄" : "⌃"}</span>
      </button>

      <Show when={expanded()}>
        <div class="makai-status__panel">
          <header class="makai-status__panel-head">
            <div>
              <div class="makai-status__eyebrow">SYSTEM MONITOR</div>
              <h3>Central de operações</h3>
            </div>
            <button class="makai-status__close" type="button" onClick={() => setExpanded(false)} aria-label="Fechar painel">×</button>
          </header>

          <div class="makai-status__cards">
            <article class="makai-status__card">
              <span class={`makai-status__dot makai-status__dot--${gateway()}`} />
              <div><strong>opencode2api</strong><small>{gatewayLabel(gateway())}</small></div>
              <button type="button" onClick={() => void probeGateway()} disabled={checking()}>{checking() ? "…" : "Testar"}</button>
            </article>
            <article class="makai-status__card">
              <span class="makai-status__dot makai-status__dot--online" />
              <div><strong>Servidor Makai</strong><small>{connectedServers()} de {currentServers()} conexões saudáveis</small></div>
            </article>
          </div>

          <div class="makai-status__section">
            <div class="makai-status__section-title">Conexões Makai</div>
            <Show when={servers.visible.length > 0} fallback={<p class="makai-status__muted">Nenhum servidor configurado.</p>}>
              <For each={servers.visible}>{(conn) => {
                const status = () => currentHealth(conn)
                return <div class="makai-status__connection">
                  <span class={`makai-status__dot makai-status__dot--${status() === "healthy" ? "online" : status() === "checking" || status() === "starting" ? "checking" : "offline"}`} />
                  <span>{servers.label(conn) || ServerConnection.key(conn)}</span>
                  <small>{status()}</small>
                </div>
              }}</For>
            </Show>
          </div>

          <div class="makai-status__section">
            <label class="makai-status__section-title" for="makai-gateway-url">Endpoint de saúde do gateway</label>
            <div class="makai-status__endpoint">
              <input id="makai-gateway-url" value={healthURL()} onChange={(event) => saveEndpoint(event.currentTarget.value)} spellcheck={false} />
              <button type="button" onClick={() => void probeGateway()} disabled={checking()}>Verificar</button>
            </div>
            <p class="makai-status__muted">{gatewayDetail()}{lastCheck() ? ` · última verificação ${lastCheck()}` : ""}</p>
          </div>

          <div class="makai-status__pending">
            <div><strong>Builds, MCPs e agentes</strong><small>Próxima integração: requer eventos e endpoints do servidor. Nenhum estado fictício é exibido.</small></div>
            <span>API pendente</span>
          </div>
        </div>
      </Show>
    </section>
  )
}
