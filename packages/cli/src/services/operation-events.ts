/** Shared operation/event contract for Bootstrap/Update/Agent Lab (core). No rendering logic. */
export type OperationPhase = "scan" | "install" | "verify" | "download" | "apply" | "rollback" | "git" | "check"

export type OperationStatus = "pending" | "running" | "ok" | "failed" | "skipped" | "blocked"

export type OperationEvent = {
  type: "start" | "progress" | "component" | "done" | "error"
  at: string
  operation?: "bootstrap" | "update" | "agent-lab" | "runtime"
  phase?: OperationPhase | string
  component?: string
  status?: OperationStatus | string
  message?: string
  current?: number
  total?: number
  percent?: number
  meta?: Record<string, unknown>
}

export type OperationState = {
  operation: OperationEvent["operation"]
  status: OperationStatus
  phase?: string
  message?: string
  updatedAt: string
  progress?: Pick<OperationEvent, "current" | "total" | "percent">
}

export function makeOperationEvent(event: OperationEvent): OperationEvent {
  const percent =
    typeof event.percent === "number"
      ? event.percent
      : event.total && event.total > 0 && typeof event.current === "number"
        ? Math.round((event.current / event.total) * 100)
        : event.type === "done"
          ? 100
          : undefined
  return { ...event, ...(percent !== undefined ? { percent } : {}) }
}
