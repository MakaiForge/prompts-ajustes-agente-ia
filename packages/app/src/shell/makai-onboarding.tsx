import { usePlatform, type BootStatus } from "@/runtime/platform/platform"
import { Button } from "@opencode/ui/button"
import { useDialog } from "@opencode/ui/context/dialog"
import { Dialog, DialogTitle } from "@opencode/ui/dialog"
import { createResource, createSignal, For, Show } from "solid-js"

type Status = { running?: boolean; api?: string; webui?: string; models?: number; detail?: string }
type Login = { webui: string; username: string; password?: string }

async function loadStatus(): Promise<Status> {
  const api = "http://127.0.0.1:8080/v1"
  const webui = "http://127.0.0.1:8081"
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
  scripts: "Scripts",
  opencode2api: "Gateway OpenCode2API",
  ffmpeg: "Áudio (ffmpeg)",
}

function bootChecks(status: BootStatus) {
  return [
    ...status.components.map((component) => ({ label: COMPONENT_LABELS[component.id] ?? component.id, ok: component.ok })),
    { label: "Binário do OpenCode2API", ok: status.files.opencode2apiBin },
    { label: "Configuração do OpenCode2API", ok: status.files.opencode2apiConfig },
    { label: "Conexão local", ok: status.files.opencode2apiConnection },
    { label: "Gateway respondendo", ok: status.gatewayRunning },
  ]
}

function Check(props: { label: string; ok: boolean }) {
  return (
    <div class="flex items-center gap-2 text-[12px] leading-5 text-v2-text-text-muted">
      <span
        class="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
        style={{
          "background-color": props.ok ? "#34d399" : "#f59e0b",
          "box-shadow": `0 0 8px ${props.ok ? "rgba(52,211,153,.55)" : "rgba(245,158,11,.5)"}`,
        }}
      />
      <span>{props.label}</span>
      <span class="ml-auto text-[11px] opacity-60">{props.ok ? "ok" : "falhou"}</span>
    </div>
  )
}

function Dot(props: { ok?: boolean; pending?: boolean }) {
  const color = () => (props.pending ? "#d08770" : props.ok ? "#a3be8c" : "#bf616a")
  return (
    <span class="mt-[6px] inline-block h-[8px] w-[8px] shrink-0 rounded-full" style={{ "background-color": color() }} />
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
  "w-full rounded-md border border-v2-border-border-base bg-v2-background-bg-base px-3 py-1.5 text-[12px] leading-5 text-v2-text-text-base outline-none focus:border-v2-border-border-strong"

export function DialogMakaiWelcome() {
  const dialog = useDialog()
  const platform = usePlatform()
  const [status] = createResource(loadStatus)
  const [credentials] = createResource(() => platform.opencode2ApiCredentials?.() ?? Promise.resolve(null))
  const [boot] = createResource(() => platform.bootstrapStatus?.() ?? Promise.resolve(undefined))
  const [updated, setUpdated] = createSignal<Login>()
  const [password, setPassword] = createSignal("")
  const [confirm, setConfirm] = createSignal("")
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal<string>()
  const login = () => updated() ?? credentials()
  const webui = () => login()?.webui ?? status()?.webui ?? "http://127.0.0.1:8081"
  const pending = () => status.loading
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
    <Dialog fit containerClass="!rounded-xl">
      <div
        class="flex w-full max-w-[560px] flex-col px-8 pb-8 pt-8 text-left [font-family:var(--v2-font-family-sans)]"
        style={{
          "background-image":
            "radial-gradient(120% 80% at 0% 0%, rgba(79,70,229,.16), transparent 60%), radial-gradient(120% 80% at 100% 100%, rgba(37,99,235,.14), transparent 60%)",
        }}
      >
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-lg border border-v2-border-border-base bg-v2-background-bg-surface text-[18px]">
            M
          </div>
          <div>
            <div class="text-[20px] font-[530] leading-7 tracking-[-0.3px] text-v2-text-text-base">
              <DialogTitle>Makai Coder</DialogTitle>
            </div>
            <div class="text-[12px] leading-5 text-v2-text-text-muted">Primeira abertura · configuração guiada</div>
          </div>
        </div>

        <div class="mt-5 rounded-md border border-v2-border-border-base bg-v2-background-bg-surface px-4 py-3">
          <Row label="OpenCode2API" ok={status()?.running} pending={pending()}>
            <Show when={!pending()} fallback="verificando...">
              {status()?.running ? "rodando em segundo plano" : `não detectado (${status()?.detail ?? "sem resposta"})`}
            </Show>
          </Row>
          <Row label="Modelos disponíveis" ok={(status()?.models ?? 0) > 0} pending={pending()}>
            <Show when={!pending()} fallback="verificando...">
              {status()?.models ?? 0} modelo(s) sincronizado(s) via /v1/models
            </Show>
          </Row>
          <Row label="API local" ok={status()?.running} pending={pending()}>
            <code>{status()?.api ?? "http://127.0.0.1:8080/v1"}</code>
          </Row>
          <Row label="WebUI" ok={status()?.running} pending={pending()}>
            <a class="underline" href={webui()} target="_blank" rel="noreferrer">
              {webui()}
            </a>
            <Show when={login()}>
              {(cred) => (
                <div class="mt-1">
                  usuário <code>{cred().username}</code>
                  <Show when={cred().password} fallback={<span> · senha definida no WebUI</span>}>
                    {" · senha "}
                    <code>{cred().password}</code>
                  </Show>
                </div>
              )}
            </Show>
            <Show when={!login()}>
              <div class="mt-1">
                senha em <code>~/.local/share/makai/opencode2api/connection.json</code>
              </div>
            </Show>
          </Row>
        </div>

        <Show when={platform.setOpenCode2ApiPassword}>
          <div class="mt-4 rounded-md border border-v2-border-border-base bg-v2-background-bg-surface px-4 py-3">
            <div class="text-[12px] font-[530] leading-5 text-v2-text-text-base">Senha do WebUI</div>
            <div class="text-[12px] leading-5 text-v2-text-text-muted">
              Defina a senha para entrar em <code>{webui()}</code>. O gateway reinicia ao salvar.
            </div>
            <div class="mt-2 flex flex-col gap-2">
              <input
                class={inputClass}
                type="password"
                autocomplete="new-password"
                placeholder="Nova senha (mín. 10 caracteres)"
                value={password()}
                onInput={(event) => setPassword(event.currentTarget.value)}
              />
              <input
                class={inputClass}
                type="password"
                autocomplete="new-password"
                placeholder="Confirmar senha"
                value={confirm()}
                onInput={(event) => setConfirm(event.currentTarget.value)}
              />
              <div class="flex items-center gap-3">
                <Button variant="contrast" size="normal" disabled={saving()} onClick={() => void save()}>
                  {saving() ? "Salvando..." : "Definir senha"}
                </Button>
                <Show when={message()}>
                  <span class="text-[12px] leading-5 text-v2-text-text-muted">{message()}</span>
                </Show>
              </div>
            </div>
          </div>
        </Show>

        <Show when={boot()}>
          {(value) => (
            <div class="mt-4 rounded-md border border-v2-border-border-base bg-v2-background-bg-surface px-4 py-3">
              <div class="flex items-baseline justify-between">
                <div class="text-[12px] font-[530] leading-5 text-v2-text-text-base">Verificação do sistema</div>
                <div class="text-[11px] leading-5 text-v2-text-text-muted">
                  {value().allOk ? "tudo ok · nada corrompido" : "atenção"}
                </div>
              </div>
              <For each={bootChecks(value())}>{(check) => <Check {...check} />}</For>
            </div>
          )}
        </Show>

        <div class="mt-5">
          <div class="text-[12px] font-[530] leading-5 text-v2-text-text-base">Próximos passos</div>
          <ol class="mt-1 list-decimal pl-5 text-[12px] leading-5 text-v2-text-text-muted">
            <For each={steps}>{(step) => <li class="py-0.5">{step}</li>}</For>
          </ol>
        </div>

        <div class="mt-4 text-[12px] leading-5 text-v2-text-text-muted">
          Diagnóstico: <code>makai doctor</code> · <code>makai mcp doctor</code> · <code>makai audio doctor</code> ·{" "}
          <code>makai bootstrap status</code>
        </div>
        <div class="mt-1 text-[12px] leading-5 text-v2-text-text-muted">
          Conexão local: <code>~/.local/share/makai/opencode2api/connection.json</code>
        </div>

        <div class="mt-6 flex gap-2">
          <Button
            variant="ghost"
            size="large"
            class="flex-1"
            onClick={() => window.open(webui(), "_blank", "noopener,noreferrer")}
          >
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
