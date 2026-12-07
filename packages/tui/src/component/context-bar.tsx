import { Show } from "solid-js"
import type { RGBA } from "@opentui/core"
import { contextBar } from "../util/context"
import { Locale } from "../util/locale"

type ContextBarTheme = {
  text: {
    base: RGBA
    muted: RGBA
    feedback?: {
      success?: { base: RGBA }
      warning?: { base: RGBA }
      error?: { base: RGBA }
    }
  }
}

export function ContextBar(props: {
  percent: number
  remaining?: number
  width?: number
  text?: boolean
  theme: ContextBarTheme
}) {
  const bar = () => contextBar(props.percent, props.width ?? 8)
  const color = () => {
    if (props.percent >= 85) return props.theme.text.feedback?.error?.base ?? props.theme.text.base
    if (props.percent >= 60) return props.theme.text.feedback?.warning?.base ?? props.theme.text.base
    return props.theme.text.feedback?.success?.base ?? props.theme.text.base
  }

  return (
    <>
      <span style={{ fg: color() }}>{"█".repeat(bar().filled)}</span>
      <span style={{ fg: props.theme.text.muted }}>{"░".repeat(bar().empty)}</span>
      <Show when={props.text !== false}>
        <span style={{ fg: props.theme.text.muted }}> {props.percent}%</span>
      </Show>
      <Show when={props.remaining !== undefined}>
        <span style={{ fg: props.theme.text.muted }}> · faltam {Locale.number(props.remaining!)}</span>
      </Show>
    </>
  )
}
