import { createSignal } from "solid-js"

export type ProcessSample = Readonly<{ cpu: number; memory: number; delay: number; time: number }>
export type RuntimeStatus = "normal" | "medium" | "high"

const [samples, setSamples] = createSignal<readonly ProcessSample[]>([])
const [runtime, setRuntime] = createSignal<RuntimeStatus>("normal")
const [available, setAvailable] = createSignal(false)

export const DevToolsPanelState = {
  samples,
  runtime,
  available,
  setSamples,
  setRuntime,
  register() {
    setAvailable(true)
    return () => setAvailable(false)
  },
  reset() {
    setSamples([])
    setRuntime("normal")
    setAvailable(false)
  },
}
