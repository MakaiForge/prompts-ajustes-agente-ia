import { RGBA } from "@opentui/core"
import { panelTheme, type PanelThemeId } from "./panel-theme-store"

// OpenTUI paints panel surfaces independently of Kitty's terminal background.
// fromHex() creates fully opaque colors, so using it here silently defeated the
// per-panel alpha values configured by Makai's Kitty themes. Keep RGB from the
// theme palette but apply the same alpha levels as PANEL_THEME_META.kitty.
function translucent(hex: string, alpha: number): RGBA {
  const color = RGBA.fromHex(hex)
  return RGBA.fromValues(color.r, color.g, color.b, alpha)
}

const palettes = {
  marinho: {
    sidebar: translucent("#0b1b34", 0.64),
    prompt: translucent("#102442", 0.58),
    footer: translucent("#09172d", 0.68),
  },
  meiaNoite: {
    sidebar: translucent("#071327", 0.72),
    prompt: translucent("#0b1c35", 0.66),
    footer: translucent("#060f20", 0.76),
  },
  cyberpunk: {
    sidebar: translucent("#28113f", 0.68),
    prompt: translucent("#102b40", 0.59),
    footer: translucent("#301039", 0.73),
  },
  vaporwave: {
    sidebar: translucent("#271747", 0.62),
    prompt: translucent("#3a2053", 0.56),
    footer: translucent("#1c214c", 0.67),
  },
} as const

type Panel = keyof (typeof palettes)["marinho"]

const byId: Record<PanelThemeId, keyof typeof palettes> = {
  marinho: "marinho",
  "meia-noite": "meiaNoite",
  cyberpunk: "cyberpunk",
  vaporwave: "vaporwave",
}

export function panelBackground(panel: Panel, fallback: RGBA): RGBA {
  return palettes[byId[panelTheme.id()]][panel] ?? fallback
}

// Dialog overlays sit above arbitrary content. A translucent surface lets the
// text behind it bleed through the rows, so composite the panel color onto the
// dialog's base color instead of keeping the panel's alpha.
export function overlayBackground(panel: Panel, base: RGBA, fallback: RGBA): RGBA {
  const surface = panelBackground(panel, fallback)
  const a = surface.a
  if (a >= 1) return surface
  const mix = (top: number, bottom: number) => top * a + bottom * (1 - a)
  return RGBA.fromValues(mix(surface.r, base.r), mix(surface.g, base.g), mix(surface.b, base.b), base.a)
}

const accents = {
  cyberpunk: {
    sidebar: RGBA.fromHex("#ff39ba"),
    prompt: RGBA.fromHex("#30faff"),
    footer: RGBA.fromHex("#f6ff38"),
  },
  vaporwave: {
    sidebar: RGBA.fromHex("#e296ff"),
    prompt: RGBA.fromHex("#ff91cf"),
    footer: RGBA.fromHex("#7ff9ee"),
  },
} as const

export function panelAccent(panel: Panel, fallback: RGBA): RGBA {
  const id = panelTheme.id()
  if (id === "cyberpunk" || id === "vaporwave") return accents[id][panel]
  return fallback
}
