import { createSignal } from "solid-js"

/**
 * Text and thinking colors, chosen by the user.
 *
 * The theme sets both; this layer lets the user recolor the message text and the model's reasoning
 * independently, plus a global text opacity, without touching anything else. It writes CSS variables on
 * the document root and persists them in localStorage, like the accent and the wallpaper settings.
 */
const TEXT_KEY = "makai.text.color.v1"
const THINKING_KEY = "makai.thinking.color.v1"
const OPACITY_KEY = "makai.text.opacity.v1"

function storedColor(key: string) {
  try {
    const value = localStorage.getItem(key)
    return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : null
  } catch {
    return null
  }
}

function storedOpacity() {
  try {
    const value = Number(localStorage.getItem(OPACITY_KEY))
    return Number.isFinite(value) && value >= 40 && value <= 100 ? value : 100
  } catch {
    return 100
  }
}

const [textColor, setTextColorSignal] = createSignal<string | null>(storedColor(TEXT_KEY))
const [thinkingColor, setThinkingColorSignal] = createSignal<string | null>(storedColor(THINKING_KEY))
const [textOpacity, setTextOpacitySignal] = createSignal<number>(storedOpacity())

function paintColor(token: string, value: string | null) {
  const root = document.documentElement
  if (value) root.style.setProperty(token, value)
  else root.style.removeProperty(token)
}

function paintOpacity(value: number) {
  document.documentElement.style.setProperty("--makai-text-opacity", value < 100 ? String(value / 100) : "")
}

export const textColors = {
  text: textColor,
  thinking: thinkingColor,
  opacity: textOpacity,
}

export function setTextColor(value: string | null) {
  setTextColorSignal(value)
  try {
    if (value) localStorage.setItem(TEXT_KEY, value)
    else localStorage.removeItem(TEXT_KEY)
  } catch {}
  paintColor("--v2-text-text-base", value)
}

export function setThinkingColor(value: string | null) {
  setThinkingColorSignal(value)
  try {
    if (value) localStorage.setItem(THINKING_KEY, value)
    else localStorage.removeItem(THINKING_KEY)
  } catch {}
  paintColor("--v2-text-text-muted", value)
}

export function setTextOpacity(value: number) {
  const next = Math.max(40, Math.min(100, Math.round(value)))
  setTextOpacitySignal(next)
  try {
    localStorage.setItem(OPACITY_KEY, String(next))
  } catch {}
  paintOpacity(next)
}

/** Re-applies the stored colors after the theme paints (a theme switch rewrites the same variables). */
export function initTextColors() {
  const text = textColor()
  const thinking = thinkingColor()
  const opacity = textOpacity()
  queueMicrotask(() => {
    if (text) paintColor("--v2-text-text-base", text)
    if (thinking) paintColor("--v2-text-text-muted", thinking)
    paintOpacity(opacity)
  })
}
