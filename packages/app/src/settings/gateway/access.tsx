import { Button } from "@opencode/ui/button"
import { For, Show, createResource, createSignal } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import { usePlatform } from "@/runtime/platform/platform"
import { SettingsRow } from "@/settings/row"
import "@/settings/settings.css"

// WARP note: `stack: dual` means the gateway pool may egress over IPv4 or IPv6; the
// per-IP free-tier limit is renewed by rotating exits (pool_size), not by the address family.
// Measured (2026-12-09): 8 parallel chats -> 8/8 OK in 2.8s; 16 -> 16/16 OK in 16.7s with pool 3.
const DEFAULT_API = "http://127.0.0.1:9090"
const DEFAULT_WEBUI = "http://127.0.0.1:9091"

type Health = {
  status?: string
  version?: string
  models?: { total?: number; exposed?: number; stale?: boolean }
  keys?: { zen?: number; go?: number; anonymous?: boolean }
  proxies?: { total?: number; healthy?: number; unhealthy?: number }
  warp?: { status?: string; stack?: string; active?: number; size?: number; cooling?: number; standby?: number }
}

type GatewayStatus =
  | { state: "checking" }
  | { state: "online"; health: Health }
  | { state: "offline"; detail: string }

type AdminSnapshot = {
  ok?: boolean
  base?: string
  username?: string
  message?: string
  counts?: { serverKeys?: number; zenKeys?: number; goKeys?: number; proxies?: number }
  config?: any
  monitor?: any
  quotas?: any
  rotation?: any
  apiKeys?: any
  logs?: any
  availability?: any
  result?: { key?: string }
}

// Flattens one level of numeric/string values so the panel can show whatever the
// gateway reports without hard-coding every field name.
function entries(value: unknown, limit = 10): Array<[string, string]> {
  if (!value || typeof value !== "object") return []
  return Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => typeof item === "number" || typeof item === "string" || typeof item === "boolean")
    .slice(0, limit)
    .map(([key, item]) => [key, String(item)])
}

async function probe(api: string): Promise<GatewayStatus> {
  try {
    const response = await fetch(api + "/healthz", { signal: AbortSignal.timeout(2500) })
    if (!response.ok) return { state: "offline", detail: "HTTP " + response.status }
    const health = (await response.json()) as Health
    return { state: "online", health }
  } catch {
    return { state: "offline", detail: "sem resposta" }
  }
}

function dotColor(state: GatewayStatus["state"]) {
  return state === "online" ? "#34d399" : state === "checking" ? "#f59e0b" : "#f87171"
}

function Stat(props: { label: string; value: string | number | undefined }) {
  return (
    <div class="flex flex-col">
      <span class="text-11-regular text-v2-text-text-muted">{props.label}</span>
      <span class="text-12-regular text-v2-text-text-base">{props.value ?? "—"}</span>
    </div>
  )
}

export function SettingsGatewayAccess() {
  const language = useLanguage()
  const platform = usePlatform()
  const [credentials, { refetch: refetchCredentials }] = createResource(
    () => platform.opencode2ApiCredentials?.() ?? Promise.resolve(null),
  )
  const [status, setStatus] = createSignal<GatewayStatus>({ state: "checking" })
  const [checking, setChecking] = createSignal(false)
  const [password, setPassword] = createSignal("")
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal<string>()
  const [showLogs, setShowLogs] = createSignal(false)
  const [snapshot, { refetch: refetchSnapshot }] = createResource(
    () => (platform.openCode2ApiSnapshot ? platform.openCode2ApiSnapshot() : Promise.resolve(undefined)),
  )
  const [admin, setAdmin] = createSignal<AdminSnapshot>()
  const [adminPassword, setAdminPassword] = createSignal("")
  const [adminBusy, setAdminBusy] = createSignal(false)
  const [adminError, setAdminError] = createSignal<string>()
  const [newKeyName, setNewKeyName] = createSignal("")
  const [revealedKey, setRevealedKey] = createSignal<string>()
  const [rotationPick, setRotationPick] = createSignal<Record<string, string>>({})
  const [upd, { refetch: refetchUpd }] = createResource(() => platform.updateCenterStatus?.() ?? Promise.resolve(undefined))
  const [updMsg, setUpdMsg] = createSignal<string>()
  const [updBusy, setUpdBusy] = createSignal(false)
  const checkUpdates = async () => {
    if (!platform.updateCenterCheck) return
    setUpdBusy(true)
    setUpdMsg(undefined)
    try {
      const r = (await platform.updateCenterCheck()) as any
      if (!r) { setUpdMsg("Sem resposta do update center."); return }
      const latest = r.latestVersion ?? r.check?.latestVersion
      const current = r.currentVersion ?? r.check?.currentVersion
      if (r.updateAvailable === true || r.action === "check-only") setUpdMsg(`Atualização disponível: ${latest ?? "nova versão"} (atual: ${current ?? "?"}). Pode aplicar pack.`)
      else if (r.updateAvailable === false || r.action === "none") setUpdMsg(`Sem atualização. (atual: ${current ?? "?"}, remoto: ${latest ?? "?"})`)
      else if (r.latestVersion) setUpdMsg(`Manifesto: ${latest} (atual: ${current ?? "?"}, comparação: ${r.comparison ?? "n/a"}).`)
      else setUpdMsg(String(r.message ?? (r.ok ? "ok" : "verificação concluída")))
      await refetchUpd()
    } catch (e) {
      setUpdMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setUpdBusy(false)
    }
  }
  const applyPack = async () => {
    if (!platform.updateCenterApplyPack) return
    if (!window.confirm("Aplicar pack de prompts/agents/knowledge no ~/.config/makai? (faz backup; sem sobrescrever config inteira)")) return
    setUpdBusy(true)
    setUpdMsg(undefined)
    try {
      const r = (await platform.updateCenterApplyPack({ confirm: true })) as any
      if (r?.ok) setUpdMsg(`Pack aplicado: ${(r.applied ?? []).join(", ") || "ok"} (backup: ${r.state?.backup ?? "—"})`)
      else setUpdMsg(String(r?.message ?? "falha ao aplicar pack"))
      await refetchUpd()
    } catch (e) {
      setUpdMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setUpdBusy(false)
    }
  }

  const webui = () => credentials()?.webui ?? DEFAULT_WEBUI
  const api = () => DEFAULT_API
  const health = () => {
    const current = status()
    return current.state === "online" ? current.health : undefined
  }

  const check = async () => {
    setChecking(true)
    setStatus({ state: "checking" })
    setStatus(await probe(api()))
    setChecking(false)
  }
  void check()

  const openWebui = () => platform.openExternal(webui())

  const savePassword = async () => {
    const next = password().trim()
    if (!next || !platform.setOpenCode2ApiPassword) return
    setSaving(true)
    setMessage(undefined)
    try {
      await platform.setOpenCode2ApiPassword(next)
      setPassword("")
      setMessage(language.t("settings.gateway.password.saved"))
      await refetchCredentials()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  const toggleLogs = async () => {
    const next = !showLogs()
    setShowLogs(next)
    if (next) await refetchSnapshot()
  }

  const loadAdmin = async (password?: string, verb = "snapshot") => {
    if (!platform.openCode2ApiAdmin) return
    setAdminBusy(true)
    setAdminError(undefined)
    try {
      const result = (await platform.openCode2ApiAdmin({ verb, ...(password ? { password } : {}) })) as AdminSnapshot
      if (result && result.ok === false) setAdminError(result.message ?? "admin indisponível")
      else {
        setAdmin(result ?? undefined)
        if (password) setAdminPassword("")
      }
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : String(error))
    } finally {
      setAdminBusy(false)
    }
  }
  const reloadGateway = async () => {
    if (!platform.openCode2ApiAdmin) return
    setAdminBusy(true)
    setAdminError(undefined)
    try {
      const result = (await platform.openCode2ApiAdmin({ verb: "reload" })) as AdminSnapshot
      if (result?.ok === false) setAdminError(result.message ?? "falha ao recarregar")
      else await loadAdmin()
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : String(error))
    } finally {
      setAdminBusy(false)
    }
  }
  void loadAdmin()

  // Runs one mutation verb through the main process and refreshes the snapshot.
  // The renderer never sees the session cookie: only the already-masked result.
  const adminAction = async (verb: string, extra: Record<string, unknown> = {}) => {
    if (!platform.openCode2ApiAdmin) return
    setAdminBusy(true)
    setAdminError(undefined)
    try {
      const result = (await platform.openCode2ApiAdmin({ verb, ...extra })) as AdminSnapshot
      if (result && result.ok === false) setAdminError(result.message ?? "ação recusada")
      else if (verb === "keys-create" && result?.result?.key) setRevealedKey(result.result.key as string)
      else {
        setRevealedKey(undefined)
        await loadAdmin()
      }
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : String(error))
    } finally {
      setAdminBusy(false)
    }
  }

  const createKey = async () => {
    const name = newKeyName().trim()
    if (!name) return
    await adminAction("keys-create", { name })
    setNewKeyName("")
  }

  return (
    <div class="settings-page" data-testid="settings-gateway-access">
      <SettingsRow
        title={language.t("settings.gateway.status.title")}
        description={language.t("settings.gateway.status.description")}
      >
        <div class="flex items-center gap-3">
          <span
            class="inline-block h-[8px] w-[8px] shrink-0 rounded-full"
            style={{ "background-color": dotColor(status().state), "box-shadow": "0 0 8px " + dotColor(status().state) }}
          />
          <span class="text-12-regular text-v2-text-text-muted">
            <Show when={status().state !== "checking"} fallback={language.t("settings.gateway.status.checking")}>
              <Show when={health()} fallback={(status() as { detail?: string }).detail ?? "offline"}>
                {(h) => (
                  <span>
                    {language.t("settings.gateway.status.online")}
                    {h().version ? " v" + h().version!.replace(/^v/, "") : ""}
                  </span>
                )}
              </Show>
            </Show>
          </span>
          <Button size="small" variant="outline" onClick={() => void check()} disabled={checking()}>
            {language.t("settings.gateway.status.check")}
          </Button>
        </div>
      </SettingsRow>

      <Show when={health()}>
        {(h) => (
          <>
            <SettingsRow
              title={language.t("settings.gateway.warp.title")}
              description={language.t("settings.gateway.warp.description")}
            >
              <div class="flex flex-wrap items-center gap-4">
                <Stat label={language.t("settings.gateway.warp.status")} value={h().warp?.status} />
                <Stat label={language.t("settings.gateway.warp.stack")} value={h().warp?.stack} />
                <Stat label={language.t("settings.gateway.warp.active")} value={h().warp?.active} />
                <Stat label={language.t("settings.gateway.warp.size")} value={h().warp?.size} />
                <Stat label={language.t("settings.gateway.warp.cooling")} value={h().warp?.cooling} />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.gateway.models.title")}
              description={language.t("settings.gateway.models.description")}
            >
              <div class="flex flex-wrap items-center gap-4">
                <Stat label={language.t("settings.gateway.models.total")} value={h().models?.total} />
                <Stat label={language.t("settings.gateway.models.exposed")} value={h().models?.exposed} />
                <Stat label={language.t("settings.gateway.proxies.title")} value={h().proxies?.healthy} />
                <Stat label={language.t("settings.gateway.keys.title")} value={h().keys?.anonymous ? "anonymous" : h().keys?.zen} />
              </div>
            </SettingsRow>
          </>
        )}
      </Show>

      <Show when={platform.openCode2ApiAdmin}>
        <SettingsRow
          title="Admin do gateway"
          description="Monitor, cotas, rotação e chaves pela API administrativa. A senha e o cookie ficam no processo principal."
        >
          <div class="flex flex-wrap items-center gap-2">
            <Button size="small" variant="outline" onClick={() => void loadAdmin()} disabled={adminBusy()}>
              {adminBusy() ? "…" : "Atualizar"}
            </Button>
            <Button size="small" variant="outline" onClick={() => void reloadGateway()} disabled={adminBusy()}>
              Recarregar config
            </Button>
            <Show when={admin()}>
              <span class="text-12-regular text-v2-text-text-muted">
                {admin()!.username ? admin()!.username + " · " : ""}
                {admin()!.base ?? ""}
              </span>
            </Show>
          </div>
          <Show when={adminError()}>
            {(text) => (
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <span class="text-12-regular text-v2-text-text-muted">{text()}</span>
                <input
                  type="password"
                  autocomplete="current-password"
                  value={adminPassword()}
                  onInput={(event) => setAdminPassword(event.currentTarget.value)}
                  placeholder="senha do WebUI"
                  class="w-48 rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
                />
                <Button
                  size="small"
                  variant="contrast"
                  onClick={() => void loadAdmin(adminPassword())}
                  disabled={adminBusy() || adminPassword().trim().length === 0}
                >
                  Entrar
                </Button>
              </div>
            )}
          </Show>
        </SettingsRow>

        <Show when={admin()?.ok ? admin() : undefined}>
          {(data) => (
            <>
              <SettingsRow title="Chaves e proxies" description="Contagens mascaradas devolvidas pela API administrativa.">
                <div class="flex flex-wrap items-center gap-4">
                  <Stat label="server keys" value={data().counts?.serverKeys} />
                  <Stat label="zen keys" value={data().counts?.zenKeys} />
                  <Stat label="go keys" value={data().counts?.goKeys} />
                  <Stat label="proxies" value={data().counts?.proxies} />
                </div>
              </SettingsRow>

              <Show when={entries(data().monitor?.metrics ?? data().monitor, 12).length > 0}>
                <SettingsRow title="Métricas" description="Contadores em memória do processo (zeram ao reiniciar).">
                  <div class="flex flex-wrap items-center gap-4">
                    <For each={entries(data().monitor?.metrics ?? data().monitor, 12)}>
                      {(item) => <Stat label={item[0]} value={item[1]} />}
                    </For>
                  </div>
                </SettingsRow>
              </Show>

              <Show when={data().config}>
                <SettingsRow
                  title="Configuração efetiva"
                  description="Visão mascarada; valores secretos nunca chegam ao renderer."
                >
                  <div class="flex flex-wrap items-center gap-4">
                    <Stat label="escuta" value={data().config?.effective?.listen ?? data().config?.listen} />
                    <Stat label="webui" value={data().config?.effective?.webui_listen ?? data().config?.webui?.listen} />
                    <Stat label="anon" value={String(data().config?.anonymous ?? "—")} />
                    <Stat label="prefer" value={data().config?.prefer} />
                    <Stat label="warp" value={String(data().config?.warp?.enabled ?? "—")} />
                  </div>
                </SettingsRow>
              </Show>

              <Show when={data().quotas}>
                <SettingsRow title="Cotas por modelo" description="Avisos de uso e limites do upstream.">
                  <pre class="max-h-48 overflow-auto rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-2 text-11-regular text-v2-text-text-muted">
                    {JSON.stringify(data().quotas, null, 2)}
                  </pre>
                </SettingsRow>
              </Show>

              <SettingsRow
                title="Chaves de API"
                description="Crie, ative/desative ou exclua server keys. A chave gerada aparece uma única vez."
              >
                <div class="flex flex-col gap-3">
                  <div class="flex flex-wrap items-center gap-2">
                    <input
                      value={newKeyName()}
                      onInput={(event) => setNewKeyName(event.currentTarget.value)}
                      placeholder="nome da nova chave"
                      class="w-48 rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
                    />
                    <Button
                      size="small"
                      variant="contrast"
                      onClick={() => void createKey()}
                      disabled={adminBusy() || newKeyName().trim().length === 0}
                    >
                      Criar chave
                    </Button>
                    <Show when={revealedKey()}>
                      {(key) => (
                        <code class="rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 px-2 py-1 text-11-regular">
                          {key()}
                        </code>
                      )}
                    </Show>
                  </div>
                  <Show
                    when={Array.isArray(data().apiKeys?.keys) && data().apiKeys.keys.length > 0}
                    fallback={<span class="text-12-regular text-v2-text-text-muted">(sem chaves)</span>}
                  >
                    <div class="flex flex-col gap-1">
                      <For each={data().apiKeys.keys as any[]}>
                        {(key) => (
                          <div class="flex flex-wrap items-center gap-2 text-12-regular">
                            <code class="text-11-regular">{key.display ?? key.id}</code>
                            <span class="text-v2-text-text-muted">{key.name}</span>
                            <span class="text-v2-text-text-muted">{key.enabled ? "ativa" : "desativada"}</span>
                            <Button
                              size="small"
                              variant="outline"
                              disabled={adminBusy()}
                              onClick={() =>
                                void adminAction("keys-update", { id: key.id, enabled: String(!key.enabled) })
                              }
                            >
                              {key.enabled ? "Desativar" : "Ativar"}
                            </Button>
                            <Button
                              size="small"
                              variant="outline"
                              disabled={adminBusy()}
                              onClick={() => void adminAction("keys-delete", { id: key.id })}
                            >
                              Excluir
                            </Button>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              </SettingsRow>

              <Show when={data().rotation?.groups?.length}>
                <SettingsRow title="Rotação" description="Modelo atual por grupo; selecione outro modelo do grupo.">
                  <div class="flex flex-col gap-3">
                    <For each={data().rotation.groups as any[]}>
                      {(group, index) => {
                        const alias = group.alias ?? (index() === 0 ? "sota" : "sweet")
                        return (
                          <div class="flex flex-wrap items-center gap-2 text-12-regular">
                            <span class="text-v2-text-text-muted">{alias}</span>
                            <span class="text-11-regular">atual: {group.current ?? "—"}</span>
                            <select
                              class="rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
                              value={rotationPick()[alias] ?? group.current ?? ""}
                              onInput={(event) =>
                                setRotationPick({ ...rotationPick(), [alias]: event.currentTarget.value })
                              }
                            >
                              <For each={(group.order ?? []) as string[]}>
                                {(model) => <option value={model}>{model}</option>}
                              </For>
                            </select>
                            <Button
                              size="small"
                              variant="outline"
                              disabled={adminBusy()}
                              onClick={() =>
                                void adminAction("rotation-select", {
                                  group: alias,
                                  model: rotationPick()[alias] ?? group.current,
                                })
                              }
                            >
                              Selecionar
                            </Button>
                          </div>
                        )
                      }}
                    </For>
                  </div>
                </SettingsRow>
              </Show>

              <SettingsRow title="Disponibilidade" description="Re-sonda os modelos grátis e mostra o estado de disponibilidade.">
                <div class="flex flex-wrap items-center gap-2">
                  <Button size="small" variant="outline" disabled={adminBusy()} onClick={() => void adminAction("models-probe")}>
                    Sondar modelos
                  </Button>
                  <span class="text-12-regular text-v2-text-text-muted">
                    {Array.isArray(data().availability?.models) ? `${data().availability.models.length} modelos` : "—"}
                  </span>
                </div>
              </SettingsRow>

              <SettingsRow title="Logs recentes" description="Anel de logs em memória (some ao reiniciar).">
                <pre class="max-h-64 overflow-auto rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-2 text-11-regular text-v2-text-text-muted">
                  <For each={Array.isArray(data().logs?.events) ? data().logs.events : []} fallback="(sem eventos)">
                    {(event) => <div>{JSON.stringify(event)}</div>}
                  </For>
                </pre>
              </SettingsRow>
            </>
          )}
        </Show>
      </Show>

      <SettingsRow
        title={language.t("settings.gateway.endpoints.title")}
        description={language.t("settings.gateway.endpoints.description")}
      >
        <div class="flex flex-col gap-1 text-12-regular text-v2-text-text-muted">
          <span>API: <code>{api()}/v1</code></span>
          <span>WebUI: <code>{webui()}</code></span>
        </div>
      </SettingsRow>

      <SettingsRow
        title={language.t("settings.gateway.open.title")}
        description={language.t("settings.gateway.open.description")}
      >
        <Button size="small" variant="outline" onClick={openWebui}>
          {language.t("settings.gateway.open.action")}
        </Button>
      </SettingsRow>

      <Show when={platform.setOpenCode2ApiPassword}>
        <SettingsRow
          title={language.t("settings.gateway.password.title")}
          description={language.t("settings.gateway.password.description")}
        >
          <div class="flex items-center gap-2">
            <input
              type="password"
              autocomplete="new-password"
              value={password()}
              onInput={(event) => setPassword(event.currentTarget.value)}
              placeholder={language.t("settings.gateway.password.placeholder")}
              class="w-48 rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
            />
            <Button
              size="small"
              variant="contrast"
              onClick={() => void savePassword()}
              disabled={saving() || password().trim().length === 0}
            >
              {saving() ? "…" : language.t("settings.gateway.password.action")}
            </Button>
          </div>
        </SettingsRow>
      </Show>

      <Show when={message()}>
        {(text) => <p class="px-1 text-12-regular text-v2-text-text-muted">{text()}</p>}
      </Show>

      <Show when={credentials()}>
        <SettingsRow
          title={language.t("settings.gateway.login.title")}
          description={language.t("settings.gateway.login.description")}
        >
          <div class="flex flex-col gap-1 text-12-regular text-v2-text-text-muted">
            <span>{language.t("settings.gateway.login.user")}: <code>{credentials()!.username}</code></span>
          </div>
        </SettingsRow>
      </Show>

      <Show when={platform.openCode2ApiSnapshot}>
        <SettingsRow
          title={language.t("settings.gateway.logs.title")}
          description={language.t("settings.gateway.logs.description")}
        >
          <Button size="small" variant="outline" onClick={() => void toggleLogs()}>
            {showLogs() ? language.t("settings.gateway.logs.hide") : language.t("settings.gateway.logs.show")}
          </Button>
        </SettingsRow>
        <Show when={showLogs()}>
          <pre
            data-testid="settings-gateway-logs"
            class="max-h-64 overflow-auto rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-2 text-11-regular text-v2-text-text-muted"
          >
            <For each={snapshot()?.logs ?? []} fallback={language.t("settings.gateway.logs.empty")}>
              {(line) => <div>{line}</div>}
            </For>
          </pre>
        </Show>
      </Show>

      <Show when={platform.updateCenterStatus || platform.updateCenterCheck}>
        <SettingsRow
          title="Atualizações Makai"
          description="Verifica manifesto configurado (sem instalar). Download/apply só por CLI com --confirm."
        >
          <div class="flex items-center gap-2">
            <Button size="small" variant="outline" onClick={() => void refetchUpd()}>Estado</Button>
            <Button size="small" variant="outline" onClick={() => void checkUpdates()} disabled={updBusy() || !platform.updateCenterCheck}>
              {updBusy() ? "..." : "Verificar"}
            </Button>
            <Button size="small" variant="contrast" onClick={() => void applyPack()} disabled={updBusy() || !platform.updateCenterApplyPack}>
              Aplicar pack
            </Button>
          </div>
        </SettingsRow>
        <Show when={updMsg() || upd()}>
          <div class="px-1 text-12-regular text-v2-text-text-muted">
            <Show when={updMsg()}>{(m) => <div>{m()}</div>}</Show>
            <Show when={(upd() as any)?.state}>{(s: any) => <div>Último apply: {s()?.product}@{s()?.version} ({s()?.channel})</div>}</Show>
          </div>
        </Show>
      </Show>
    </div>
  )
}
