import { RGBA } from "@opentui/core"

const graphWidth = 23

type StatTheme = { text: { muted: RGBA; base: RGBA } }

export function ProcessStat(props: {
  theme: StatTheme
  label: string
  values: readonly number[]
  unit: string
  decimals?: number
  graphWidth?: number
}) {
  const value = () => {
    const value = props.values.at(-1)
    if (value === undefined) return "--"
    return `${value.toFixed(props.decimals ?? 1)}${props.unit}`
  }
  return (
    <box flexDirection="row" backgroundColor="transparent">
      <box width={7}>
        <text fg={props.theme.text.muted}>{props.label}</text>
      </box>
      <box flexGrow={1} minWidth={0}>
        <text fg={props.values.length ? props.theme.text.base : props.theme.text.muted}>
          {brailleGraph(props.values, props.graphWidth ?? graphWidth)}
        </text>
      </box>
      <box width={8} alignItems="flex-end">
        <text fg={props.values.length ? props.theme.text.base : props.theme.text.muted}>{value()}</text>
      </box>
    </box>
  )
}

export function brailleGraph(values: readonly number[], width = graphWidth) {
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  const points = [...Array<number | undefined>(width * 2 - values.length).fill(values.at(0)), ...values].slice(
    -width * 2,
  )
  const dots = [
    [6, 2, 1, 0],
    [7, 5, 4, 3],
  ]
  return Array.from({ length: width }, (_, index) => {
    const bits = [points[index * 2], points[index * 2 + 1]].reduce<number>((result, value, column) => {
      if (value === undefined) return result
      const height = 1 + Math.round((range === 0 ? 0 : (value - min) / range) * 3)
      return dots[column].slice(0, height).reduce<number>((bits, dot) => bits | (1 << dot), result)
    }, 0)
    return String.fromCodePoint(0x2800 + bits)
  }).join("")
}
