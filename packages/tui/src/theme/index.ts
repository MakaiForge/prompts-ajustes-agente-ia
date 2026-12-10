import {
  migrateV1,
  migrateV1NewDesigns,
  parseThemeDocument,
  type ThemeDocument,
  type ModeDefinition,
} from "@opencode/theme/tui"
import { resolveThemeColors } from "./resolve"
import { DEFAULT_THEMES, type Theme, type ThemeV1Json } from "./v1"
import makaiClassic from "./assets/v2/makai-classic.json" with { type: "json" }
import opencode from "./assets/v2/makai.json" with { type: "json" }
import makaicode from "./assets/v2/makaicode.json" with { type: "json" }
import makaicode2 from "./assets/v2/makaicode2.json" with { type: "json" }
import mytheme from "./assets/mytheme.json" with { type: "json" }
import opencodeOriginal from "./assets/opencode.json" with { type: "json" }

export { DEFAULT_THEMES, type Theme, type ThemeV1Json } from "./v1"

export type ThemeDocumentSource = Record<string, unknown>

let customThemes: Record<string, ThemeDocumentSource> = {}
let systemTheme: ThemeDocumentSource | undefined
const listeners = new Set<(themes: Record<string, ThemeDocumentSource>) => void>()
const parsed = { current: new WeakMap<object, ThemeDocument>(), newDesigns: new WeakMap<object, ThemeDocument>() }
type BothModes = ThemeDocument & {
  readonly light: ModeDefinition
  readonly dark: ModeDefinition
}
let makaiTheme: BothModes | undefined
let makaiClassicTheme: BothModes | undefined

/** The default "makai" theme. */
export function getMakaiTheme() {
  makaiTheme ??= parseThemeDocument(opencode, "makai") as BothModes
  return makaiTheme
}

/** The previous "makai" theme, offered as "makai-classic". */
export function getMakaiClassicTheme() {
  makaiClassicTheme ??= parseThemeDocument(makaiClassic, "makai-classic") as BothModes
  return makaiClassicTheme
}

let makaicodeTheme: BothModes | undefined
let makaicode2Theme: ThemeDocument | undefined

export function getMakaicodeTheme() {
  makaicodeTheme ??= parseThemeDocument(makaicode, "makaicode") as BothModes
  return makaicodeTheme
}

export function getMakaicode2Theme() {
  makaicode2Theme ??= parseThemeDocument(makaicode2, "makaicode2")
  return makaicode2Theme
}

function listThemes(): Record<string, ThemeDocumentSource> {
  // Priority: defaults < custom files < generated system.
  const themes: Record<string, ThemeDocumentSource> = {
    ...DEFAULT_THEMES,
    makai: mytheme,
    "makai-v2": getMakaiTheme(),
    opencode: opencodeOriginal,
    "opencode-classic": getMakaiClassicTheme(),
    "makai-classic": getMakaiClassicTheme(),
    makaicode: getMakaicodeTheme(),
    mytheme,
    ...customThemes,
  }
  return {
    ...themes,
    system: systemTheme ?? themes.system ?? themes.opencode,
  }
}

function syncThemes() {
  const themes = listThemes()
  for (const listener of listeners) listener(themes)
}

export function allThemes() {
  return listThemes()
}

export function isThemeSource(source: unknown): source is ThemeDocumentSource {
  if (typeof source !== "object" || source === null || Array.isArray(source)) return false
  return "theme" in source || "base" in source
}

export function parseTheme(source: ThemeDocumentSource, name = "theme", options: { newDesigns?: boolean } = {}) {
  const cache = options.newDesigns ? parsed.newDesigns : parsed.current
  const cached = cache.get(source)
  if (cached) return cached

  const migrate = options.newDesigns ? migrateV1NewDesigns : migrateV1
  const document = "theme" in source ? migrate(source as ThemeV1Json) : parseThemeDocument(source, name)

  cache.set(source, document)
  return document
}

export function subscribeThemes(listener: (themes: Record<string, ThemeDocumentSource>) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setCustomThemes(themes: Record<string, unknown>) {
  customThemes = Object.fromEntries(
    Object.entries(themes).filter((entry): entry is [string, ThemeDocumentSource] => isThemeSource(entry[1])),
  )
  syncThemes()
}

export function setSystemTheme(theme: ThemeDocumentSource | undefined) {
  systemTheme = theme
  syncThemes()
}

export function hasTheme(name: string) {
  if (!name) return false
  return allThemes()[name] !== undefined
}

export function resolveTheme(theme: ThemeV1Json, mode: "dark" | "light"): Theme {
  const resolved = resolveThemeColors(theme, mode)
  return {
    ...resolved.theme,
    _hasSelectedListItemText: resolved.hasSelectedListItemText,
    thinkingOpacity: resolved.thinkingOpacity,
  }
}
