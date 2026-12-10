import type { UiI18n } from "@opencode/ui/context/i18n"

/** Duração legível (s/m/h) para o tempo decorrido de uma tool em execução. */
export function formatElapsed(totalSeconds: number, i18n: UiI18n): string {
  const total = Math.max(0, Math.floor(totalSeconds))
  const numfmt = new Intl.NumberFormat(i18n.locale())
  if (total < 60) return i18n.t("ui.message.duration.seconds", { count: numfmt.format(total) })
  if (total < 3600)
    return i18n.t("ui.message.duration.minutesSeconds", {
      minutes: numfmt.format(Math.floor(total / 60)),
      seconds: numfmt.format(total % 60),
    })
  return i18n.t("ui.message.duration.hoursMinutes", {
    hours: numfmt.format(Math.floor(total / 3600)),
    minutes: numfmt.format(Math.floor(total / 60) % 60),
  })
}