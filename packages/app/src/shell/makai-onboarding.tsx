import { usePlatform, type BootStatus } from "@/runtime/platform/platform"
import { Button } from "@opencode/ui/button"
import { useDialog } from "@opencode/ui/context/dialog"
import { Dialog, DialogTitle } from "@opencode/ui/dialog"
import { createEffect, createResource, createSignal, For, onCleanup, Show } from "solid-js"

type Status = { running?: boolean; api?: string; webui?: string; models?: number; detail?: string }
type Login = { webui: string; username: string; password?: string }
type Tab = "bootstrap" | "update" | "agentlab"

async function loadStatus(): Promise<Status> {
  const api = "http://127.0.0.1:9090/v1"
  const webui = "http://127.0.0.1:9091"
  try {
    const res = await fetch(`${api}/models`, { signal: AbortSignal.timeout(1500) })
    if (!res.ok) return { running: false, api, webui, detail: `HTTP ${res.status}` }
    const data = (await res.json().catch(() => undefined)) as any
    const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : []
    return { running: true, api, webui, models: list.length }
  } catch {
    return { running: false, api, webui, detail: "sem resposta" }
  }
}

const COMPONENT_LABELS: Record<string, string> = {
  unrestricted: "Agentes e prompts",
  "opencode-defaults": "Configuração padrão",
  "mcp-opencode2api": "Gateway OpenCode2API",
  "tool-ffmpeg": "ffmpeg",
  uv: "uv/uvx (Python)",
}

function bootChecks(boot: BootStatus) {
  const seen = new Set(boot.components.map((c) => c.id))
  const extra = [
    { id: "gateway", label: "Gateway ativo", ok: boot.gatewayRunning, detail: boot.gatewayRunning ? "ok" : "parado" },
    { id: "opencode2api-bin", label: "Binário OpenCode2API", ok: boot.files.opencode2apiBin, detail: boot.files.opencode2apiBin ? "ok" : "ausente" },
    { id: "opencode2api-config", label: "Config OpenCode2API", ok: boot.files.opencode2apiConfig, detail: boot.files.opencode2apiConfig ? "ok" : "ausente" },
  ].filter((c) => !seen.has(c.id))
  return [...boot.components.map((c) => ({ ...c, label: COMPONENT_LABELS[c.id] ?? c.id })), ...extra]
}

function ProgressBar(props: { percent: number; phase?: string }) {
  const pct = () => Math.max(0, Math.min(100, props.percent))
  return (
    <div class="mt-3">
      <div class="h-[10px] w-full overflow-hidden rounded-full border border-white/10 bg-white/[0.06]">
        <div
          class="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{
            width: `${pct()}%`,
            background: "linear-gradient(90deg, #6366f1 0%, #22d3ee 45%, #34d399 100%)",
            "box-shadow": "0 0 18px rgba(99,102,241,.45)",
          }}
        />
      </div>
      <div class="mt-1 flex justify-between text-[10px] text-v2-text-text-muted/70">
        <span>0%</span>
        <span>{props.phase ?? "scan / install / verify"}</span>
        <span>100%</span>
      </div>
    </div>
  )
}

function Row(props: { label: string; ok?: boolean; pending?: boolean; children: any }) {
  return (
    <div class="flex items-center gap-2 py-1.5 text-[12px] leading-5 text-white/80">
      <span
        class="inline-block h-[8px] w-[8px] shrink-0 rounded-full"
        style={{
          "background-color": props.pending ? "#f59e0b" : props.ok ? "#34d399" : "#fb7185",
          "box-shadow": `0 0 10px ${props.pending ? "rgba(245,158,11,.35)" : props.ok ? "rgba(52,211,153,.45)" : "rgba(251,113,133,.35)"}`,
        }}
      />
      <span class="min-w-[120px] text-white/55">{props.label}</span>
      <span class="min-w-0 flex-1 truncate">{props.children}</span>
    </div>
  )
}

const inputClass = "w-full rounded-md border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-white outline-none placeholder:text-white/25 focus:border-white/25"

function TabButton(props: { active: boolean; label: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      class={`rounded-lg border px-3 py-2 text-left transition-colors ${props.active ? "border-cyan-300/30 bg-cyan-300/10" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"}`}
    >
      <div class={`text-[11px] font-[560] ${props.active ? "text-cyan-100" : "text-white/75"}`}>{props.label}</div>
      <div class="text-[10px] text-white/40">{props.sub}</div>
    </button>
  )
}

export function DialogMakaiWelcome() {
  const dialog = useDialog()
  const platform = usePlatform()
  const [tab, setTab] = createSignal<Tab>("bootstrap")
  const [status] = createResource(loadStatus)
  const [credentials] = createResource(() => platform.opencode2ApiCredentials?.() ?? Promise.resolve(null))
  const [boot, { refetch: refetchBoot }] = createResource(() => platform.bootstrapStatus?.() ?? Promise.resolve(undefined))
  const [lab, { refetch: refetchLab }] = createResource(() => (platform.agentLabStatus ? platform.agentLabStatus() : Promise.resolve(undefined)))
  const [doctor] = createResource(() => (platform.doctorStatus ? platform.doctorStatus() : Promise.resolve(undefined)))
  const [upd, { refetch: refetchUpd }] = createResource(() => (platform.updateCenterStatus ? platform.updateCenterStatus() : Promise.resolve(undefined)))
  const [updated, setUpdated] = createSignal<Login>()
  const [password, setPassword] = createSignal("")
  const [confirm, setConfirm] = createSignal("")
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal<string>()
  const login = () => updated() ?? credentials()
  const webui = () => login()?.webui ?? status()?.webui ?? "http://127.0.0.1:9091"
  const pending = () => status.loading
  const progress = () => boot()?.progress
  const percent = () => {
    const p = progress()?.percent
    if (typeof p === "number") return p
    const b = boot()
    if (!b) return 0
    const total = b.components.length || 1
    const ok = b.components.filter((c) => c.ok).length
    return Math.round((ok / total) * 100)
  }
  const done = () => {
    const p = progress()
    if (!p) return true
    return p.type === "done" || p.percent === 100
  }

  createEffect(() => {
    if (!platform.bootstrapStatus) return
    if (done()) return
    const t = setInterval(() => void refetchBoot(), 900)
    onCleanup(() => clearInterval(t))
  })

  const save = async () => {
    const next = password()
    if (next.length < 10) return setMessage("A senha precisa ter pelo menos 10 caracteres.")
    if (next !== confirm()) return setMessage("As senhas não coincidem.")
    setSaving(true)
    setMessage(undefined)
    try {
      await platform.setOpenCode2ApiPassword?.(next)
      setUpdated({ webui: webui(), username: login()?.username ?? "admin", password: next })
      setPassword("")
      setConfirm("")
      setMessage("Senha definida. O gateway foi reiniciado.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  const title = () => tab() === "bootstrap" ? "MAKAI BOOTSTRAP" : tab() === "update" ? "MAKAI UPDATE SERVERS" : "MAKAI AGENT LAB"
  const subtitle = () => tab() === "bootstrap"
    ? "Preparação do ambiente · scan, instalação e verificação"
    : tab() === "update"
      ? "Versão local, canal e estado de atualização (sem progresso falso)"
      : "Conhecimento/agentes locais · estado real do provisionamento"

  return (
    <Dialog fit containerClass="!rounded-2xl !border-white/10 !bg-transparent !shadow-2xl">
      <div
        class="relative flex w-full max-w-[760px] flex-col overflow-hidden rounded-2xl border border-white/10 px-8 pb-8 pt-8 text-left [font-family:var(--v2-font-family-sans)]"
        style={{
          background: "linear-gradient(180deg, rgba(18,20,34,.82) 0%, rgba(10,12,20,.78) 100%)",
          "backdrop-filter": "blur(18px) saturate(120%)",
          "-webkit-backdrop-filter": "blur(18px) saturate(120%)",
          "box-shadow": "0 20px 80px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.08)",
        }}
      >
        <div class="pointer-events-none absolute -top-24 -left-20 h-56 w-56 rounded-full" style={{ background: "radial-gradient(circle, rgba(99,102,241,.35), transparent 68%)" }} />
        <div class="pointer-events-none absolute -right-16 -bottom-20 h-56 w-56 rounded-full" style={{ background: "radial-gradient(circle, rgba(34,211,238,.22), transparent 68%)" }} />

        <div class="relative flex items-center gap-4">
          <div class="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/10" style={{ background: "linear-gradient(135deg, rgba(76,29,149,.45), rgba(30,58,138,.35))", "box-shadow": "0 10px 30px rgba(99,102,241,.28), 0 0 0 1px rgba(167,139,250,.12)" }}>
            <div class="absolute inset-0" style={{ background: "radial-gradient(circle at 30% 30%, rgba(167,139,250,.45), transparent 55%)" }} />
            <img src="/makai-logo.png" alt="Makai" class="relative h-10 w-10 object-contain" style={{ filter: "drop-shadow(0 0 10px rgba(167,139,250,.55))" }} />
          </div>
          <div class="min-w-0">
            <div class="text-[22px] font-[600] leading-7 tracking-[-0.4px] text-white"><DialogTitle>{title()}</DialogTitle></div>
            <div class="text-[12px] leading-5 text-white/60">{subtitle()}</div>
          </div>
          <div class="ml-auto rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/70">
            {boot()?.allOk ? "ambiente pronto" : "verificando ambiente"}
          </div>
        </div>

        <div class="relative mt-5 grid grid-cols-3 gap-2">
          <TabButton active={tab() === "bootstrap"} label="Bootstrap" sub="Ambiente e dependências" onClick={() => setTab("bootstrap")} />
          <TabButton active={tab() === "update"} label="Update Servers" sub="Versão e releases" onClick={() => setTab("update")} />
          <TabButton active={tab() === "agentlab"} label="Agent Lab" sub="Knowledge e agentes" onClick={() => setTab("agentlab")} />
        </div>

        <Show when={tab() === "bootstrap"}>
          <div class="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-4" style={{ "backdrop-filter": "blur(8px)" }}>
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[13px] font-[560] text-white">Diagnóstico do Makai</div>
                <div class="text-[11px] leading-5 text-white/55">Análise automática de componentes, dependências e integridade.</div>
              </div>
              <div class="rounded-md border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] tabular-nums text-white/75">{percent()}%</div>
            </div>
            <ProgressBar percent={percent()} phase={progress()?.phase} />
            <Show when={progress()?.message || progress()?.component}>
              <div class="mt-2 flex items-center gap-2 text-[11px] text-white/55">
                <span class="inline-block h-1.5 w-1.5 rounded-full bg-cyan-300" style={{ "box-shadow": "0 0 10px rgba(103,232,249,.8)" }} />
                <span class="truncate">{progress()?.component ? `${COMPONENT_LABELS[progress()?.component ?? ""] ?? progress()?.component}: ` : ""}{progress()?.message ?? (progress()?.status ?? "")}</span>
              </div>
            </Show>
          </div>

          <div class="relative mt-4 grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <div class="mb-2 text-[12px] font-[560] text-white">Status local</div>
              <Row label="OpenCode2API" ok={status()?.running} pending={pending()}><Show when={!pending()} fallback="verificando...">{status()?.running ? "rodando em segundo plano" : `não detectado (${status()?.detail ?? "sem resposta"})`}</Show></Row>
              <Row label="Modelos" ok={(status()?.models ?? 0) > 0} pending={pending()}><Show when={!pending()} fallback="verificando...">{status()?.models ?? 0} modelo(s) sincronizado(s)</Show></Row>
              <Row label="WebUI" ok={status()?.running} pending={pending()}><a class="underline decoration-white/20 underline-offset-2 hover:text-white" href={webui()} target="_blank" rel="noreferrer">{webui()}</a></Row>
            </div>
            <div class="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <div class="mb-2 flex items-center justify-between">
                <div class="text-[12px] font-[560] text-white">Componentes</div>
                <div class="text-[10px] text-white/45">{boot()?.components.filter((c) => c.ok).length ?? 0}/{boot()?.components.length ?? 0} ok</div>
              </div>
              <div class="max-h-[148px] overflow-auto pr-1">
                <Show when={boot()} fallback={<div class="text-[12px] text-white/50">Analisando...</div>}>
                  {(value) => <For each={bootChecks(value())}>{(check) => (
                    <div class="flex items-center gap-2 py-1 text-[11px] text-white/70">
                      <span class="inline-block h-[7px] w-[7px] shrink-0 rounded-full" style={{ "background-color": check.ok ? "#34d399" : "#f59e0b", "box-shadow": `0 0 8px ${check.ok ? "rgba(52,211,153,.45)" : "rgba(245,158,11,.35)"}` }} />
                      <span class="min-w-0 flex-1 truncate">{check.label}</span>
                      <span class={`shrink-0 ${check.ok ? "text-emerald-300/80" : "text-amber-300/80"}`}>{check.ok ? "ok" : "pendente"}</span>
                    </div>
                  )}</For>}
                </Show>
              </div>
            </div>
          </div>
        </Show>

        <Show when={tab() === "update"}>
          <div class="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[13px] font-[560] text-white">Makai Update / Download</div>
                <div class="mt-1 text-[11px] leading-5 text-white/55">Estado real local. Download/apply só com confirmação; sem progresso simulado.</div>
              </div>
              <button type="button" class="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-white/70 hover:bg-white/[0.08]" onClick={() => { void refetchUpd() }}>Atualizar</button>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-3">
              <div class="rounded-lg border border-white/10 bg-black/15 px-3 py-3">
                {(() => {
                  const s = (upd() as any)?.state
                  return <>
                    <Row label="Versão local" ok={!!platform.version}>{platform.version ?? "desconhecida"}</Row>
                    <Row label="Plataforma" ok={true}>{platform.platform}</Row>
                    <Row label="Último apply" ok={!!s} pending={upd.loading}>{s ? `${s.product}@${s.version} (${s.channel})` : (upd.loading ? "lendo..." : "nenhum")}</Row>
                    <Row label="Artefato" ok={!!s?.artifactId} pending={upd.loading}>{s?.artifactId ?? "—"}</Row>
                    <Row label="SHA256" ok={!!s?.sha256} pending={upd.loading}>{s?.sha256 ? String(s.sha256).slice(0, 12) + "…" : "—"}</Row>
                  </>
                })()}
              </div>
              <div class="rounded-lg border border-white/10 bg-black/15 px-3 py-3">
                <div class="text-[11px] font-[560] text-white/80">Ações reais (CLI)</div>
                <div class="mt-2 space-y-1 text-[11px] text-white/55">
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai update-center check &lt;manifest&gt;</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai update-center download &lt;manifest&gt; --json</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai update-center apply &lt;manifest&gt; --target ... --confirm</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai update-center rollback --confirm</code></div>
                </div>
                <div class="mt-3 text-[10px] text-white/40">Manifesto file/file://https. SHA256 verificado. Sem install sem --confirm.</div>
              </div>
            </div>
          </div>
        </Show>

        <Show when={tab() === "agentlab"}>
          <div class="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[13px] font-[560] text-white">Makai Agent Lab</div>
                <div class="mt-1 text-[11px] leading-5 text-white/55">Estado local real (git/knowledge). Operações remotas só com confirmação explícita.</div>
              </div>
              <button type="button" class="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-white/70 hover:bg-white/[0.08]" onClick={() => { void refetchLab(); void refetchBoot() }}>Atualizar</button>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-3">
              <div class="rounded-lg border border-white/10 bg-black/15 px-3 py-3">
                {(() => {
                  const s = lab() as any
                  const k = s?.knowledge
                  return <>
                    <Row label="Repo Git" ok={!!s?.isGitRepo} pending={lab.loading}>{s?.isGitRepo ? (s?.branch ?? "ok") : (lab.loading ? "lendo..." : "não detectado")}</Row>
                    <Row label="HEAD" ok={!!s?.head} pending={lab.loading}>{s?.head ?? "—"}</Row>
                    <Row label="Origin" ok={!!s?.origin} pending={lab.loading}>{s?.origin ?? "sem remote"}</Row>
                    <Row label="Dirty" ok={!s?.dirtyCount} pending={lab.loading}>{typeof s?.dirtyCount === "number" ? String(s.dirtyCount) : "—"}</Row>
                    <Row label="Ahead/Behind" ok={(s?.ahead ?? 0) === 0 && (s?.behind ?? 0) === 0} pending={lab.loading}>{s ? `${s?.ahead ?? 0}/${s?.behind ?? 0}` : "—"}</Row>
                    <Row label="Knowledge" ok={!!k?.index && !!k?.selector} pending={lab.loading}>{k ? (k.index && k.selector ? "INDEX+selector ok" : "incompleto") : "—"}</Row>
                  </>
                })()}
              </div>
              <div class="rounded-lg border border-white/10 bg-black/15 px-3 py-3">
                <div class="text-[11px] font-[560] text-white/80">Ações reais (CLI)</div>
                <div class="mt-2 space-y-1 text-[11px] text-white/55">
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai agent-lab status --json</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai agent-lab fetch origin --confirm</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai agent-lab pull origin --confirm</code></div>
                  <div><code class="rounded bg-black/20 px-1 py-0.5 text-white/75">makai agent-lab push origin --confirm</code></div>
                </div>
                <div class="mt-3 text-[10px] text-white/40">Sem push automático. Sem remote automático. Confirmação obrigatória.</div>
                <Show when={lab() && ((lab() as any).guards?.issues?.length ?? 0) > 0}>
                  <div class="mt-2 text-[10px] text-amber-200/80">Guardas: {(((lab() as any).guards?.issues) ?? []).join(", ")}</div>
                </Show>
              </div>
            </div>
          </div>
        </Show>

        <Show when={platform.setOpenCode2ApiPassword && tab() === "bootstrap"}>
          <div class="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
            <div class="text-[12px] font-[560] text-white">Senha do WebUI</div>
            <div class="mt-0.5 text-[11px] leading-5 text-white/55">Defina a senha para entrar em <code class="rounded bg-black/20 px-1 py-0.5 text-white/75">{webui()}</code>. O gateway reinicia ao salvar.</div>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <input class={inputClass} type="password" autocomplete="new-password" placeholder="Nova senha (mín. 10 caracteres)" value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
              <input class={inputClass} type="password" autocomplete="new-password" placeholder="Confirmar senha" value={confirm()} onInput={(e) => setConfirm(e.currentTarget.value)} />
            </div>
            <div class="mt-3 flex items-center gap-3">
              <Button variant="contrast" size="normal" disabled={saving()} onClick={() => void save()}>{saving() ? "Salvando..." : "Definir senha"}</Button>
              <Show when={message()}><span class="text-[11px] leading-5 text-white/60">{message()}</span></Show>
              <Show when={login()?.password}><span class="ml-auto text-[11px] text-white/40">senha atual: <code class="text-white/65">{login()?.password}</code></span></Show>
            </div>
          </div>
        </Show>

        <div class="relative mt-4 flex items-center justify-between gap-3 text-[11px] text-white/40">
          <div class="truncate">Diagnóstico: <code>makai doctor</code> · <code>makai bootstrap status</code> · <code>makai bootstrap python</code></div>
          <div class="shrink-0">{platform.platform === "desktop" ? "Desktop" : platform.platform}</div>
        </div>

        <div class="relative mt-5 flex gap-2">
          <Button variant="ghost" size="large" class="flex-1 !border !border-white/10 !bg-white/[0.03] !text-white/80 hover:!bg-white/[0.07]" onClick={() => window.open(webui(), "_blank", "noopener,noreferrer")}>Abrir WebUI</Button>
          <Button variant="contrast" size="large" class="flex-1" autofocus onClick={() => dialog.close()}>Continuar</Button>
        </div>
      </div>
    </Dialog>
  )
}
