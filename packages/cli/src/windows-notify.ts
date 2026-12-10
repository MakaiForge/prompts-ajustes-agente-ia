import { spawnSync } from "node:child_process"

export function windowsDesktopNotify(title: string, message: string) {
  if (process.platform !== "win32") return { ok: false as const, reason: "not-windows" }
  if (process.env.MAKAI_WINDOWS_TOAST === "0") return { ok: false as const, reason: "disabled" }
  // Best-effort native toast (Windows 10+). No external deps; fallback is silent.
  const ps = [
    "$ErrorActionPreference='SilentlyContinue';",
    "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null;",
    "$t=[Windows.UI.Notifications.ToastNotificationManager];",
    "$x=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);",
    "$n=$x.GetElementsByTagName('text');",
    `$n.Item(0).AppendChild($x.CreateTextNode(${JSON.stringify(title)})) > $null;`,
    `$n.Item(1).AppendChild($x.CreateTextNode(${JSON.stringify(message)})) > $null;`,
    "$toast=[Windows.UI.Notifications.ToastNotification]::new($x);",
    "$t::CreateToastNotifier('Makai').Show($toast);",
  ].join(" ")
  const r = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], {
    stdio: "ignore",
    timeout: 5000,
    windowsHide: true,
  })
  return { ok: r.status === 0, reason: r.status === 0 ? "shown" : "unavailable" as const }
}

export function isWindowsTerminalLike() {
  return process.platform === "win32" || !!process.env.WT_SESSION || !!process.env.PSModulePath
}

export function actionable2ApiHint(diag?: {
  running?: boolean
  auth?: string
  supervisorPid?: number
  gatewayPid?: number
  models?: number
  needsUpstreamCredential?: boolean
  anonymous?: boolean
  setupUrls?: { zen?: string; go?: string }
}) {
  const ok = !!diag?.running && diag?.auth !== "unreachable"
  if (!ok) {
    const reason = !diag?.supervisorPid
      ? "supervisor parado"
      : !diag?.running
        ? "gateway não escutando"
        : diag?.auth === "unauthorized"
          ? "chave de API rejeitada (conflito de instância/config)"
          : diag?.models === 0
            ? "gateway sem modelos disponíveis"
            : "gateway não saudável"
    return `2API indisponível: ${reason}. Ação: rode \`makai opencode2api recover\` (ou \`makai opencode2api restart\`).`
  }
  if (diag?.needsUpstreamCredential) {
    const zen = diag.setupUrls?.zen ?? "https://opencode.ai/zen"
    const go = diag.setupUrls?.go ?? "https://opencode.ai/zen/go"
    return `2API rodando em modo anônimo (sem chave Zen/Go). Para reduzir 429: abra a WebUI do 2API e adicione uma chave. Zen: ${zen} | Go: ${go}`
  }
  return null
}
