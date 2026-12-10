import { createSignal } from "solid-js"

/**
 * The accent color, chosen by the user.
 *
 * The theme sets every default color; this layer only lets the user re-color the accent (focus rings,
 * active icons, the Matrix rain, link text) without losing the rest of the theme. It writes a few CSS
 * variables on the document root, so it composes with any theme, and it is persisted in localStorage
 * the same way the wallpaper settings are.
 */
const KEY = "makai.accent.v1"
const STRENGTH_KEY = "makai.accent.strength.v1"

/** The variables an accent override paints. Kept to the accent family so the theme's contrast stays intact. */
const TOKENS = [
  "--v2-icon-icon-accent",
  "--v2-icon-icon-accent-hover",
  "--v2-text-text-accent",
  "--v2-text-text-accent-hover",
] as const

function stored() {
  try {
    const value = localStorage.getItem(KEY)
    return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : null
  } catch {
    return null
  }
}

function hover(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16)
  const clamp = (x: number) => Math.max(0, Math.min(255, Math.round(x)))
  const lift = (channel: number) => clamp(channel + (channel < 128 ? 40 : -30))
  const r = lift((n >> 16) & 255)
  const g = lift((n >> 8) & 255)
  const b = lift(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`
}

function storedStrength() {
  try {
    const value = Number(localStorage.getItem(STRENGTH_KEY))
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 100
  } catch {
    return 100
  }
}

const [accent, setAccentSignal] = createSignal<string | null>(stored())
const [strength, setStrengthSignal] = createSignal<number>(storedStrength())

/**
 * The chosen color at the chosen intensity: at 100 it is exactly the color, lower values mix it toward the
 * theme's own accent, so a theme's hue still shows through when the user only wants a tint.
 */
function mixed(value: string, amount: number, base?: string) {
  if (amount >= 100 || !base) return value
  const parse = (hex: string) => Number.parseInt(hex.slice(1, 7), 16)
  const a = parse(value)
  const b = parse(base)
  const t = amount / 100
  const blend = (shift: number) => {
    const x = (a >> shift) & 255
    const y = (b >> shift) & 255
    return Math.round(y + (x - y) * t)
  }
  return `#${((blend(16) << 16) | (blend(8) << 8) | blend(0)).toString(16).padStart(6, "0")}`
}

function themeAccent() {
  const root = document.documentElement
  const value = getComputedStyle(root).getPropertyValue("--v2-text-text-accent").trim()
  return /^#[0-9a-fA-F]{6}/.test(value) ? value.slice(0, 7) : undefined
}

function paint(value: string | null, amount = strength()) {
  const root = document.documentElement
  if (!value) {
    for (const token of TOKENS) root.style.removeProperty(token)
    root.style.removeProperty("--makai-accent")
    return
  }
  const base = themeAccent()
  const color = mixed(value, amount, base)
  root.style.setProperty("--makai-accent", color)
  root.style.setProperty("--v2-icon-icon-accent", color)
  root.style.setProperty("--v2-icon-icon-accent-hover", hover(color))
  root.style.setProperty("--v2-text-text-accent", color)
  root.style.setProperty("--v2-text-text-accent-hover", hover(color))
}

export function accentColor() {
  return accent()
}

export function accentStrength() {
  return strength()
}

export function setAccentStrength(value: number) {
  const next = Math.max(0, Math.min(100, Math.round(value)))
  setStrengthSignal(next)
  try {
    localStorage.setItem(STRENGTH_KEY, String(next))
  } catch {}
  if (accent()) paint(accent(), next)
}

export function setAccentColor(value: string | null) {
  setAccentSignal(value)
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch {}
  paint(value)
}

/** Re-applies a stored accent after the theme paints (a theme switch rewrites the same variables). */
export function initAccent() {
  const value = accent()
  if (value) queueMicrotask(() => paint(value))
}
