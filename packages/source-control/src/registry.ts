export * as SourceControlRegistry from "./registry.js"

import type { Definition } from "./definition.js"
import type { Forge } from "./remote.js"

export interface RegistryOptions {
  /** Extra host -> forge claims from config, for self-hosted or enterprise instances. */
  readonly hostOverrides?: Readonly<Record<string, Forge>>
}

/** Finds the provider definition for a host, honoring user overrides first. */
export function resolve(
  host: string,
  definitions: readonly Definition[],
  options: RegistryOptions = {},
): Definition | undefined {
  const normalized = host.toLowerCase()
  const override = options.hostOverrides?.[normalized]
  if (override) return definitions.find((definition) => definition.id === override)
  return definitions.find((definition) => definition.hosts.some((known) => normalized === known || normalized.endsWith(`.${known}`)))
}
