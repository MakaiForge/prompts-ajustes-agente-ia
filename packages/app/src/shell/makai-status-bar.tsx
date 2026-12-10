import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { ServerConnection, useServers } from "@/runtime/server/registry"
import { useServerOptional } from "@/runtime/server/current"
import { useGlobal } from "@/runtime/server/runtime"
import { usePluginAttachment } from "@/runtime/plugin/attachment"
import "./makai-status-bar.css"

type GatewayState = "checking" | "online" | "degraded" | "offline" | "unknown"

const STORAGE_KEY = "makai.gateway.health-url.v1"
const DEFAULT_HEALTH_URL = "http://127.0.0.1:9090/healthz"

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
  const currentHealth = (conn: ServerConnection.Any) =>
    global.servers.health[ServerConnection.key(conn)]?.type ?? "checking"

  // Background work of the routed session (subagents, background shells, jobs). The status bar is inside the plugin
  // attachment, which holds the routed session; on Home nothing is routed and the list is empty.
  const attachment = usePluginAttachment()
  const background = createMemo(() => attachment.current()?.background ?? [])

  // The MCP servers of the routed session's directory, read from the synced server list so their state is live.
  const data = useServerOptional()?.ctx.data
  const directory = createMemo(() => attachment.current()?.directory)
  const mcps = createMemo(() => {
    const dir = directory()
    if (!data || !dir) return []
    return (data.location.mcp.server.list({ directory: dir }) ?? []).toSorted((a, b) => a.name.localeCompare(b.name))
  })
  const mcpSummary = () => {
    const items = mcps()
    if (items.length === 0) return ""
    const connected = items.filter((item) => item.status.status === "connected").length
    return `${connected}/${items.length} MCPs`
  }
  const backgroundCount = () => background().length
  const backgroundLabel = () => {
    const items = background()
    if (items.length === 0) return ""
    const subagents = items.filter((item) => item.type === "subagent").length
    const shells = items.length - subagents
    const parts: string[] = []
    if (subagents) parts.push(`${subagents} ${subagents === 1 ? "agente" : "agentes"}`)
    if (shells) parts.push(`${shells} ${shells === 1 ? "shell" : "shells"}`)
    return parts.join(" · ")
  }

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
        <span class="makai-status__summary">
          Makai {connectedServers()}/{currentServers()}
        </span>
        <Show when={mcpSummary()}>
          <span class="makai-status__divider" />
          <span class="makai-status__mcp-pill" title="MCPs da sessão">
            <span class="makai-status__mcp-pill-dot" />
            {mcpSummary()}
          </span>
        </Show>
        <Show when={backgroundCount() > 0}>
          <span class="makai-status__divider" />
          <span class="makai-status__working" data-slot="makai-status-working" title="Trabalhando em segundo plano">
            <span class="makai-status__orbit" aria-hidden="true">
              <span class="makai-status__orbit-dot" />
            </span>
            <span class="makai-status__working-label">segundo plano · {backgroundLabel()}</span>
          </span>
        </Show>
        <span class="makai-status__chevron">{expanded() ? "⌄" : "⌃"}</span>
      </button>

      <Show when={expanded()}>
        <div class="makai-status__panel">
          <header class="makai-status__panel-head">
            <div>
              <div class="makai-status__eyebrow">SYSTEM MONITOR</div>
              <h3>Central de operações</h3>
            </div>
            <button
              class="makai-status__close"
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Fechar painel"
            >
              ×
            </button>
          </header>

          <div class="makai-status__cards">
            <article class="makai-status__card">
              <span class={`makai-status__dot makai-status__dot--${gateway()}`} />
              <div>
                <strong>opencode2api</strong>
                <small>{gatewayLabel(gateway())}</small>
              </div>
              <button type="button" onClick={() => void probeGateway()} disabled={checking()}>
                {checking() ? "…" : "Testar"}
              </button>
            </article>
            <article class="makai-status__card">
              <span class="makai-status__dot makai-status__dot--online" />
              <div>
                <strong>Servidor Makai</strong>
                <small>
                  {connectedServers()} de {currentServers()} conexões saudáveis
                </small>
              </div>
            </article>
          </div>

          <div class="makai-status__section">
            <div class="makai-status__section-title">Conexões Makai</div>
            <Show
              when={servers.visible.length > 0}
              fallback={<p class="makai-status__muted">Nenhum servidor configurado.</p>}
            >
              <For each={servers.visible}>
                {(conn) => {
                  const status = () => currentHealth(conn)
                  return (
                    <div class="makai-status__connection">
                      <span
                        class={`makai-status__dot makai-status__dot--${status() === "healthy" ? "online" : status() === "checking" || status() === "starting" ? "checking" : "offline"}`}
                      />
                      <span>{servers.label(conn) || ServerConnection.key(conn)}</span>
                      <small>{status()}</small>
                    </div>
                  )
                }}
              </For>
            </Show>
          </div>

          <div class="makai-status__section">
            <div class="makai-status__section-head">
              <div class="makai-status__section-title">MCPs da sessão</div>
              <Show when={mcps().length > 0}>
                <span class="makai-status__section-meta">
                  {mcps().filter((i) => i.status.status === "connected").length}/{mcps().length} conectados
                </span>
              </Show>
            </div>
            <Show when={mcps().length > 0} fallback={<p class="makai-status__muted">Nenhum MCP nesta sessão.</p>}>
              <div class="makai-status__mcp-grid">
                <For each={mcps()}>
                  {(item) => {
                    const ok = () => item.status.status === "connected"
                    const wait = () => item.status.status === "pending"
                    return (
                      <div
                        class="makai-status__mcp"
                        data-status={item.status.status}
                        title={`${item.title || item.name} · ${item.status.status}`}
                      >
                        <span
                          class={`makai-status__dot makai-status__dot--${ok() ? "online" : wait() ? "checking" : "offline"}`}
                        />
                        <span class="makai-status__mcp-name">{item.title || item.name}</span>
                        <span class="makai-status__mcp-state">{ok() ? "on" : wait() ? "…" : "off"}</span>
                      </div>
                    )
                  }}
                </For>
              </div>
            </Show>
          </div>

          <div class="makai-status__section">
            <label class="makai-status__section-title" for="makai-gateway-url">
              Endpoint de saúde do gateway
            </label>
            <div class="makai-status__endpoint">
              <input
                id="makai-gateway-url"
                value={healthURL()}
                onChange={(event) => saveEndpoint(event.currentTarget.value)}
                spellcheck={false}
              />
              <button type="button" onClick={() => void probeGateway()} disabled={checking()}>
                Verificar
              </button>
            </div>
            <p class="makai-status__muted">
              {gatewayDetail()}
              {lastCheck() ? ` · última verificação ${lastCheck()}` : ""}
            </p>
          </div>

          <div class="makai-status__section">
            <div class="makai-status__section-head">
              <div class="makai-status__section-title">Trabalho em segundo plano</div>
              <Show when={backgroundCount() > 0}>
                <span class="makai-status__section-meta">{backgroundCount()} ativo(s)</span>
              </Show>
            </div>
            <Show
              when={backgroundCount() > 0}
              fallback={<p class="makai-status__muted">Nada rodando em segundo plano nesta sessão.</p>}
            >
              <div class="makai-status__mcp-grid">
                <For each={background()}>
                  {(task) => (
                    <div class="makai-status__mcp" data-status="working" title={task.label || task.id}>
                      <span class="makai-status__dot makai-status__dot--working" />
                      <span class="makai-status__mcp-name">{task.label || task.id}</span>
                      <span class="makai-status__mcp-state">{task.type === "subagent" ? (task.agent ?? "agent") : "shell"}</span>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </div>
      </Show>
    </section>
  )
}
