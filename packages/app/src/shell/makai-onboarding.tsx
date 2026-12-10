import { usePlatform, type BootStatus } from "@/runtime/platform/platform"
import { Button } from "@opencode/ui/button"
import { useDialog } from "@opencode/ui/context/dialog"
import { Dialog, DialogTitle } from "@opencode/ui/dialog"
import { createEffect, createResource, createSignal, For, onCleanup, Show } from "solid-js"

type Status = { running?: boolean; api?: string; webui?: string; models?: number; detail?: string }
type Login = { webui: string; username: string; password?: string }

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
  scripts: "Scripts locais",
  opencode2api: "Gateway OpenCode2API",
  ffmpeg: "Áudio (ffmpeg)",
  "system-deps": "Dependências do sistema",
  "mcp-tts-whatsapp": "MCP TTS/WhatsApp",
  "mcp-whatsapp-web": "MCP WhatsApp Web",
}

const phaseLabel = (phase?: string) => {
  if (phase === "scan") return "Escaneando componentes"
  if (phase === "install") return "Instalando / reparando"
  if (phase === "verify") return "Verificando integridade"
  return "Preparando ambiente"
}

const statusLabel = (status?: string) => {
  if (status === "installing") return "em andamento"
  if (status === "ok") return "ok"
  if (status === "failed") return "falhou"
  if (status === "skipped") return "pulado"
  return "aguardando"
}

function bootChecks(status: BootStatus) {
  return [
    ...status.components.map((component) => ({
      label: COMPONENT_LABELS[component.id] ?? component.id,
      ok: component.ok,
      detail: component.detail,
    })),
    { label: "Binário do OpenCode2API", ok: status.files.opencode2apiBin, detail: undefined },
    { label: "Configuração do OpenCode2API", ok: status.files.opencode2apiConfig, detail: undefined },
    { label: "Conexão local", ok: status.files.opencode2apiConnection, detail: undefined },
    { label: "Gateway respondendo", ok: status.gatewayRunning, detail: undefined },
  ]
}

function Dot(props: { ok?: boolean; pending?: boolean }) {
  const color = () => (props.pending ? "#f59e0b" : props.ok ? "#34d399" : "#fb7185")
  return (
    <span
      class="mt-[6px] inline-block h-[8px] w-[8px] shrink-0 rounded-full"
      style={{ "background-color": color(), "box-shadow": `0 0 10px ${color()}66` }}
    />
  )
}

function Row(props: { label: string; ok?: boolean; pending?: boolean; children: any }) {
  return (
    <div class="flex items-start gap-3 py-1.5">
      <Dot ok={props.ok} pending={props.pending} />
      <div class="min-w-0 flex-1">
        <div class="text-[12px] font-[530] leading-5 text-v2-text-text-base">{props.label}</div>
        <div class="break-words text-[12px] leading-5 text-v2-text-text-muted">{props.children}</div>
      </div>
    </div>
  )
}

const inputClass =
  "w-full rounded-md border border-white/10 bg-black/20 px-3 py-2 text-[12px] leading-5 text-v2-text-text-base outline-none backdrop-blur-sm focus:border-indigo-400/50"

function ProgressBar(props: { percent: number; phase?: string }) {
  const pct = () => Math.max(0, Math.min(100, Math.round(props.percent)))
  return (
    <div class="mt-3">
      <div class="mb-1.5 flex items-center justify-between text-[11px] leading-4 text-v2-text-text-muted">
        <span>{phaseLabel(props.phase)}</span>
        <span class="tabular-nums text-v2-text-text-base">{pct()}%</span>
      </div>
      <div class="h-[10px] w-full overflow-hidden rounded-full border border-white/10 bg-black/25 shadow-inner">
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
        <span>scan / install / verify</span>
        <span>100%</span>
      </div>
    </div>
  )
}

export function DialogMakaiWelcome() {
  const dialog = useDialog()
  const platform = usePlatform()
  const [status] = createResource(loadStatus)
  const [credentials] = createResource(() => platform.opencode2ApiCredentials?.() ?? Promise.resolve(null))
  const [boot, { refetch: refetchBoot }] = createResource(() => platform.bootstrapStatus?.() ?? Promise.resolve(undefined))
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

  const steps = [
    "Abra a WebUI do OpenCode2API e faça login.",
    "Cadastre suas contas/modelos no OpenCode2API.",
    "Reinicie o Makai para sincronizar o provider.",
  ]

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

  return (
    <Dialog fit containerClass="!rounded-2xl !border-white/10 !bg-transparent !shadow-2xl">
      <div
        class="relative flex w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-white/10 px-8 pb-8 pt-8 text-left [font-family:var(--v2-font-family-sans)]"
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
          <div
            class="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/10"
            style={{ background: "linear-gradient(135deg, rgba(76,29,149,.45), rgba(30,58,138,.35))", "box-shadow": "0 10px 30px rgba(99,102,241,.28), 0 0 0 1px rgba(167,139,250,.12)" }}
          >
            <div class="absolute inset-0" style={{ background: "radial-gradient(circle at 30% 30%, rgba(167,139,250,.45), transparent 55%)" }} />
            <img src="/makai-logo.png" alt="Makai" class="relative h-10 w-10 object-contain" style={{ filter: "drop-shadow(0 0 10px rgba(167,139,250,.55))" }} />
          </div>
          <div class="min-w-0">
            <div class="text-[22px] font-[600] leading-7 tracking-[-0.4px] text-white">
              <DialogTitle>Makai Coder</DialogTitle>
            </div>
            <div class="text-[12px] leading-5 text-white/60">Bootstrap inteligente · scan, instalação e verificação</div>
          </div>
          <div class="ml-auto rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/70">
            {boot()?.allOk ? "ambiente pronto" : "verificando ambiente"}
          </div>
        </div>

        <div class="relative mt-5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-4" style={{ "backdrop-filter": "blur(8px)" }}>
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="text-[13px] font-[560] text-white">Diagnóstico do Makai</div>
              <div class="text-[11px] leading-5 text-white/55">Análise automática de componentes, dependências e integridade.</div>
            </div>
            <div class="rounded-md border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] tabular-nums text-white/75">
              {percent()}%
            </div>
          </div>
          <ProgressBar percent={percent()} phase={progress()?.phase} />
          <Show when={progress()?.message || progress()?.component}>
            <div class="mt-2 flex items-center gap-2 text-[11px] text-white/55">
              <span class="inline-block h-1.5 w-1.5 rounded-full bg-cyan-300" style={{ "box-shadow": "0 0 10px rgba(103,232,249,.8)" }} />
              <span class="truncate">
                {progress()?.component ? `${COMPONENT_LABELS[progress()?.component ?? ""] ?? progress()?.component}: ` : ""}
                {progress()?.message ?? statusLabel(progress()?.status)}
              </span>
            </div>
          </Show>
        </div>

        <div class="relative mt-4 grid grid-cols-2 gap-3">
          <div class="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
            <div class="mb-2 text-[12px] font-[560] text-white">Status local</div>
            <Row label="OpenCode2API" ok={status()?.running} pending={pending()}>
              <Show when={!pending()} fallback="verificando...">
                {status()?.running ? "rodando em segundo plano" : `não detectado (${status()?.detail ?? "sem resposta"})`}
              </Show>
            </Row>
            <Row label="Modelos" ok={(status()?.models ?? 0) > 0} pending={pending()}>
              <Show when={!pending()} fallback="verificando...">
                {status()?.models ?? 0} modelo(s) sincronizado(s)
              </Show>
            </Row>
            <Row label="WebUI" ok={status()?.running} pending={pending()}>
              <a class="underline decoration-white/20 underline-offset-2 hover:text-white" href={webui()} target="_blank" rel="noreferrer">{webui()}</a>
            </Row>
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

        <Show when={platform.setOpenCode2ApiPassword}>
          <div class="relative mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
            <div class="text-[12px] font-[560] text-white">Senha do WebUI</div>
            <div class="mt-0.5 text-[11px] leading-5 text-white/55">
              Defina a senha para entrar em <code class="rounded bg-black/20 px-1 py-0.5 text-white/75">{webui()}</code>. O gateway reinicia ao salvar.
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <input class={inputClass} type="password" autocomplete="new-password" placeholder="Nova senha (mín. 10 caracteres)" value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
              <input class={inputClass} type="password" autocomplete="new-password" placeholder="Confirmar senha" value={confirm()} onInput={(e) => setConfirm(e.currentTarget.value)} />
            </div>
            <div class="mt-3 flex items-center gap-3">
              <Button variant="contrast" size="normal" disabled={saving()} onClick={() => void save()}>
                {saving() ? "Salvando..." : "Definir senha"}
              </Button>
              <Show when={message()}>
                <span class="text-[11px] leading-5 text-white/60">{message()}</span>
              </Show>
              <Show when={login()?.password}>
                <span class="ml-auto text-[11px] text-white/40">senha atual: <code class="text-white/65">{login()?.password}</code></span>
              </Show>
            </div>
          </div>
        </Show>

        <div class="relative mt-4 flex items-center justify-between gap-3 text-[11px] text-white/40">
          <div class="truncate">Diagnóstico: <code>makai doctor</code> · <code>makai bootstrap status</code></div>
          <div class="shrink-0">{platform.platform === "desktop" ? "Desktop" : platform.platform}</div>
        </div>

        <div class="relative mt-5 flex gap-2">
          <Button variant="ghost" size="large" class="flex-1 !border !border-white/10 !bg-white/[0.03] !text-white/80 hover:!bg-white/[0.07]" onClick={() => window.open(webui(), "_blank", "noopener,noreferrer")}>
            Abrir WebUI
          </Button>
          <Button variant="contrast" size="large" class="flex-1" autofocus onClick={() => dialog.close()}>
            Continuar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
