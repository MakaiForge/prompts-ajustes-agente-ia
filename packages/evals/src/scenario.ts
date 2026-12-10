export * as EvalScenario from "./scenario.js"

/**
 * A scenario is data, not code: one prompt plus checks over the agent's reply.
 *
 * Checks are small and deterministic so a scenario can gate CI without a
 * network call. `contains`, `matches` and `equals` cover most cases; `custom`
 * covers the rest without hiding what it asserts.
 */
export type Check =
  | { readonly kind: "contains"; readonly value: string; readonly caseInsensitive?: boolean }
  | { readonly kind: "matches"; readonly pattern: string; readonly flags?: string }
  | { readonly kind: "not-contains"; readonly value: string }
  | { readonly kind: "equals"; readonly value: string }
  | { readonly kind: "custom"; readonly name: string; readonly run: (output: string) => boolean | Promise<boolean> }

export interface Scenario {
  readonly name: string
  /** Model and provider are ids the runner resolves; omitted means "the default". */
  readonly model?: string
  readonly prompt: string
  readonly checks: readonly Check[]
  /** Tags for filtering, e.g. `["smoke", "tools"]`. */
  readonly tags?: readonly string[]
}
