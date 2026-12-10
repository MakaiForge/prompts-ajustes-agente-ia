import { createSignal } from "solid-js"
import type { Platform } from "@/runtime/platform/platform"
import { isAnimatedWallpaper } from "./wallpaper-player"
import "./wallpaper.css"

const KEY = "makai.wallpaper.v1"

// Two independent sliders: the app background and the controls (menus, tabs, buttons, popovers).
const OPACITY_KEY = "makai.wallpaper.opacity.v1"

const CONTROLS_OPACITY_KEY = "makai.controls.opacity.v1"

// The surfaces never become fully opaque: 100% still lets a hint of the photo through, as asked.
const OPACITY_MAX = 95

const OPACITY_DEFAULT = 85

const CONTROLS_OPACITY_DEFAULT = 90

function storedOpacity(key = OPACITY_KEY, fallback = OPACITY_DEFAULT) {
  try {
    const value = Number(localStorage.getItem(key))

    if (Number.isFinite(value) && value > 0) return Math.max(1, Math.min(OPACITY_MAX, value))
  } catch {}

  return fallback
}

function stored() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

const [manual, setManual] = createSignal<string | null>(stored())

// A rotating folder image is a blob URL that lives for the session; the manual one is persisted.
const [rotating, setRotating] = createSignal<string | null>(null)

// How the photos of the chosen folders are picked: shuffled, in file-name order, or animated ones first.
export type WallpaperOrder = "random" | "name" | "animated-first"

const [rotation, setRotation] = createSignal<{
  folder?: string
  folders?: string[]
  intervalMinutes?: number
  order?: WallpaperOrder
}>({})

export type WallpaperFit = "cover" | "contain" | "fill" | "auto" | "tile"

export type WallpaperPosition =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"

export type WallpaperTransition =
  | "none"
  | "fade"
  | "blur"
  | "zoom"
  | "slide"
  | "slide-up"
  | "rotate"
  | "dissolve"

const FIT_KEY = "makai.wallpaper.fit.v1"

const POSITION_KEY = "makai.wallpaper.position.v1"

const TRANSITION_KEY = "makai.wallpaper.transition.v1"

const TRANSITION_MS_KEY = "makai.wallpaper.transition-ms.v1"

const FITS: WallpaperFit[] = ["cover", "contain", "fill", "auto", "tile"]

const POSITIONS: WallpaperPosition[] = [
  "center",
  "top",
  "bottom",
  "left",
  "right",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
]

const TRANSITIONS: WallpaperTransition[] = ["none", "fade", "blur", "zoom", "slide", "slide-up", "rotate", "dissolve"]

function storedEnum<T extends string>(key: string, allowed: T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key)

    if (!value) return fallback

    // SAFETY: the stored string is only returned when it is one of the allowed literals.
    const match = allowed.find((item) => item === value)

    if (match) return match
  } catch {}

  return fallback
}

function storedTransitionMs() {
  try {
    const value = Number(localStorage.getItem(TRANSITION_MS_KEY))

    if (Number.isFinite(value) && value > 0) return Math.max(100, Math.min(2000, value))
  } catch {}

  return 600
}

const [fit, setFitSignal] = createSignal<WallpaperFit>(storedEnum(FIT_KEY, FITS, "cover"))

const [position, setPositionSignal] = createSignal<WallpaperPosition>(storedEnum(POSITION_KEY, POSITIONS, "center"))

const [transition, setTransitionSignal] = createSignal<WallpaperTransition>(
  storedEnum(TRANSITION_KEY, TRANSITIONS, "fade"),
)

const [transitionMs, setTransitionMsSignal] = createSignal(storedTransitionMs())

const wallpaper = () => rotating() ?? manual()

let objectUrl: string | undefined

let timer: ReturnType<typeof setInterval> | undefined

let lastImage: string | null = null

// Crossfade: the previous photo is painted on a `::after` layer that animates out over the new one,
// so a wallpaper change is not an abrupt swap. Restarting needs the attribute to be absent for one
// style pass, which is why it is deleted, forced to flush, then set again.
function playTransition() {
  try {
    const mode = transition()

    if (mode === "none") return

    const root = document.documentElement

    delete root.dataset.makaiWallpaperAnim
    void root.offsetWidth
    root.dataset.makaiWallpaperAnim = mode
  } catch {}
}

function applyDom(value: string | null) {
  try {
    if (value && animation()) {
      // Drawn by the animated player: the canvas is the photo, so no CSS photo or leftover
      // transition (which would keep animating an old image). The attribute stays set because the
      // surfaces' transparency remap is gated on it; the CSS photo itself is gated on the class,
      // which the shell only applies to still photos.
      document.documentElement.style.removeProperty("--makai-wallpaper-prev")
      document.documentElement.dataset.makaiWallpaper = ""
      delete document.documentElement.dataset.makaiWallpaperAnim
      lastImage = null
      // The surfaces' transparency remap is gated on the active attribute too, and this branch
      // returns before the one below: without it an animated photo left every surface opaque.
      applyActive()
      return
    }

    if (value) {
      const root = document.documentElement

      // The current photo becomes the outgoing layer, then it is swapped for the new one.
      if (lastImage && lastImage !== value) root.style.setProperty("--makai-wallpaper-prev", `url("${lastImage}")`)

      root.dataset.makaiWallpaper = ""

      if (lastImage && lastImage !== value) playTransition()
    } else {
      document.documentElement.style.removeProperty("--makai-wallpaper-prev")
      delete document.documentElement.dataset.makaiWallpaper
    }

    lastImage = value

    applyActive()
  } catch {}
}

// The surface transparency remap (wallpaper.css) is keyed on this attribute. It stays on whenever
// there is a photo, animated or not: the animated one is drawn on the canvas instead of as a CSS
// background, but the surfaces above it must keep following the opacity sliders all the same.
function applyActive() {
  try {
    if (wallpaper()) document.documentElement.dataset.makaiWallpaperActive = ""
    else delete document.documentElement.dataset.makaiWallpaperActive
  } catch {}
}

function applyFit(value: WallpaperFit) {
  try {
    document.documentElement.dataset.makaiWallpaperFit = value
  } catch {}
}

function applyPosition(value: WallpaperPosition) {
  try {
    document.documentElement.dataset.makaiWallpaperPosition = value
  } catch {}
}

function applyTransition(value: WallpaperTransition, ms = transitionMs()) {
  try {
    document.documentElement.dataset.makaiWallpaperTransition = value
    document.documentElement.style.setProperty("--makai-wallpaper-transition", `${ms}ms`)
  } catch {}
}

const [opacity, setOpacitySignal] = createSignal(storedOpacity())

const [controlsOpacity, setControlsOpacitySignal] = createSignal(
  storedOpacity(CONTROLS_OPACITY_KEY, CONTROLS_OPACITY_DEFAULT),
)

// The typing bar has its own backing, independent from the background and the controls.
const INPUT_OPACITY_KEY = "makai.input.opacity.v1"

const INPUT_OPACITY_DEFAULT = 90

function storedInputOpacity() {
  try {
    const value = Number(localStorage.getItem(INPUT_OPACITY_KEY))

    if (Number.isFinite(value) && value > 0) return Math.max(1, Math.min(100, value))
  } catch {}

  return INPUT_OPACITY_DEFAULT
}

const [inputOpacity, setInputOpacitySignal] = createSignal(storedInputOpacity())

// Dots and the background-work ring in the status bar have their own slider: they are tiny and often
// need to read brighter or dimmer than the surrounding surfaces.
const INDICATOR_OPACITY_KEY = "makai.indicator.opacity.v1"

const INDICATOR_OPACITY_DEFAULT = 100

function storedIndicatorOpacity() {
  try {
    const value = Number(localStorage.getItem(INDICATOR_OPACITY_KEY))

    if (Number.isFinite(value) && value > 0) return Math.max(20, Math.min(100, value))
  } catch {}

  return INDICATOR_OPACITY_DEFAULT
}

const [indicatorOpacity, setIndicatorOpacitySignal] = createSignal(storedIndicatorOpacity())

// The navigation buttons (home, search, new session, settings) are transparent by design; this raises a
// backing behind them from 0% (none, as today) up to a full layer tint.
const NAV_OPACITY_KEY = "makai.nav.opacity.v1"

const NAV_OPACITY_DEFAULT = 0

function storedNavOpacity() {
  try {
    const value = Number(localStorage.getItem(NAV_OPACITY_KEY))

    if (Number.isFinite(value) && value >= 0) return Math.max(0, Math.min(100, value))
  } catch {}

  return NAV_OPACITY_DEFAULT
}

const [navOpacity, setNavOpacitySignal] = createSignal(storedNavOpacity())

// Chat-only opacity, independent of the wallpaper: the user's message bubble and the model's reasoning
// are not "surfaces" the wallpaper remap covers, so they get their own sliders.
const MESSAGE_OPACITY_KEY = "makai.message.opacity.v1"

const THINKING_OPACITY_KEY = "makai.thinking.opacity.v1"

function storedChatOpacity(key: string) {
  try {
    const value = Number(localStorage.getItem(key))

    if (Number.isFinite(value) && value >= 0) return Math.max(0, Math.min(100, value))
  } catch {}

  return 100
}

const [messageOpacity, setMessageOpacitySignal] = createSignal(storedChatOpacity(MESSAGE_OPACITY_KEY))

const [thinkingOpacity, setThinkingOpacitySignal] = createSignal(storedChatOpacity(THINKING_OPACITY_KEY))

function applyOpacity(value: number, variable = "--makai-surface-opacity") {
  try {
    document.documentElement.style.setProperty(variable, `${value}%`)
  } catch {}
}

// Indicators are read as a 0..1 fraction so the CSS can scale both `opacity` and `color-mix` alpha.
function applyIndicatorOpacity(value: number) {
  try {
    document.documentElement.style.setProperty("--makai-indicator-opacity", String(value / 100))
  } catch {}
}

applyDom(stored())

applyActive()

applyFit(fit())

applyPosition(position())

applyTransition(transition())

applyOpacity(opacity())

applyOpacity(controlsOpacity(), "--makai-controls-opacity")

applyOpacity(inputOpacity(), "--makai-input-opacity")

applyOpacity(navOpacity(), "--makai-nav-opacity")

applyIndicatorOpacity(indicatorOpacity())

applyOpacity(messageOpacity(), "--makai-message-opacity")

document.documentElement.style.setProperty("--makai-thinking-opacity", String(thinkingOpacity() / 100))

export {
  controlsOpacity,
  fit,
  indicatorOpacity,
  inputOpacity,
  messageOpacity,
  navOpacity,
  opacity,
  thinkingOpacity,
  position,
  rotation,
  transition,
  transitionMs,
  wallpaper,
}

export function setFit(value: WallpaperFit) {
  try {
    localStorage.setItem(FIT_KEY, value)
  } catch {}

  setFitSignal(value)
  applyFit(value)
}

export function setPosition(value: WallpaperPosition) {
  try {
    localStorage.setItem(POSITION_KEY, value)
  } catch {}

  setPositionSignal(value)
  applyPosition(value)
}

export function setTransition(value: WallpaperTransition) {
  try {
    localStorage.setItem(TRANSITION_KEY, value)
  } catch {}

  setTransitionSignal(value)
  applyTransition(value)
}

export function setTransitionMs(value: number) {
  const next = Math.max(100, Math.min(2000, Math.round(value)))

  try {
    localStorage.setItem(TRANSITION_MS_KEY, String(next))
  } catch {}

  setTransitionMsSignal(next)
  applyTransition(transition(), next)
}

export function setOpacity(value: number) {
  const next = Math.max(1, Math.min(OPACITY_MAX, Math.round(value)))

  try {
    localStorage.setItem(OPACITY_KEY, String(next))
  } catch {}

  setOpacitySignal(next)
  applyOpacity(next)
}

export function setControlsOpacity(value: number) {
  const next = Math.max(1, Math.min(OPACITY_MAX, Math.round(value)))

  try {
    localStorage.setItem(CONTROLS_OPACITY_KEY, String(next))
  } catch {}

  setControlsOpacitySignal(next)
  applyOpacity(next, "--makai-controls-opacity")
}

export function setInputOpacity(value: number) {
  const next = Math.max(1, Math.min(100, Math.round(value)))

  try {
    localStorage.setItem(INPUT_OPACITY_KEY, String(next))
  } catch {}

  setInputOpacitySignal(next)
  applyOpacity(next, "--makai-input-opacity")
}

export function setNavOpacity(value: number) {
  const next = Math.max(0, Math.min(100, Math.round(value)))

  try {
    localStorage.setItem(NAV_OPACITY_KEY, String(next))
  } catch {}

  setNavOpacitySignal(next)
  applyOpacity(next, "--makai-nav-opacity")
}

export function setIndicatorOpacity(value: number) {
  const next = Math.max(20, Math.min(100, Math.round(value)))

  try {
    localStorage.setItem(INDICATOR_OPACITY_KEY, String(next))
  } catch {}

  setIndicatorOpacitySignal(next)
  applyIndicatorOpacity(next)
}

export const OPACITY_LIMITS = { min: 1, max: OPACITY_MAX, default: OPACITY_DEFAULT }

export const INPUT_OPACITY_LIMITS = { min: 1, max: 100, default: INPUT_OPACITY_DEFAULT }

export function setMessageOpacity(value: number) {
  const next = Math.max(0, Math.min(100, Math.round(value)))

  try {
    localStorage.setItem(MESSAGE_OPACITY_KEY, String(next))
  } catch {}

  setMessageOpacitySignal(next)
  applyOpacity(next, "--makai-message-opacity")
}

export function setThinkingOpacity(value: number) {
  const next = Math.max(0, Math.min(100, Math.round(value)))

  try {
    localStorage.setItem(THINKING_OPACITY_KEY, String(next))
  } catch {}

  setThinkingOpacitySignal(next)
  document.documentElement.style.setProperty("--makai-thinking-opacity", String(next / 100))
}

export const NAV_OPACITY_LIMITS = { min: 0, max: 100, default: NAV_OPACITY_DEFAULT }

export const CHAT_OPACITY_LIMITS = { min: 0, max: 100, default: 100 }

export const INDICATOR_OPACITY_LIMITS = { min: 20, max: 100, default: INDICATOR_OPACITY_DEFAULT }

export function setWallpaper(value: string | null) {
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch {}

  setManual(value)

  if (!rotating()) {
    // A chosen animated photo (kept as-is by the shrink worker) goes to the canvas player like a
    // rotated one; a still goes to the CSS background.
    setAnimation(value ? animatedPhoto(value) : undefined)
    applyDom(value)
  }

  applyActive()
}

// An animated photo arrives as a data URL whose media type says it is animated: gif and webp are only
// passed through when animated, and a png only when it has animation chunks (a still png is re-encoded
// as jpeg). The bytes are decoded back for the player, which needs an ArrayBuffer.
function animatedPhoto(value: string): { data: ArrayBuffer; name: string } | undefined {
  const match = /^data:image\/(gif|webp|png|apng);base64,/.exec(value)

  if (!match) return undefined

  try {
    const binary = atob(value.slice(match[0].length))
    const bytes = new Uint8Array(binary.length)

    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)

    const extension = match[1] === "png" ? "apng" : match[1]

    return { data: bytes.buffer, name: `photo.${extension}` }
  } catch {
    return undefined
  }
}

function mime(name: string) {
  const extension = name.split(".").pop()?.toLowerCase()

  if (extension === "png") return "image/png"

  if (extension === "webp") return "image/webp"

  if (extension === "gif") return "image/gif"

  if (extension === "apng") return "image/apng"

  return "image/jpeg"
}

// The animated player draws the photo on a canvas sized to the window; the CSS background keeps the
// still photos. It is a signal so the shell restarts the player whenever a new photo arrives.
const [animation, setAnimation] = createSignal<{ data: ArrayBuffer; name: string } | undefined>()

export { animation as wallpaperAnimation }

export async function nextWallpaper(platform: Platform) {
  const next = await platform.nextWallpaper?.()

  if (!next) return

  setAnimation(isAnimatedWallpaper(next.name) ? { data: next.data, name: next.name } : undefined)

  const url = URL.createObjectURL(new Blob([next.data], { type: mime(next.name) }))

  // The previous blob is still painted on the outgoing layer during the crossfade, so it is released
  // only after the transition, never before it.
  const previous = objectUrl
  if (previous) setTimeout(() => URL.revokeObjectURL(previous), transition() === "none" ? 0 : transitionMs() + 250)

  objectUrl = url

  setRotating(url)
  applyDom(url)
  applyActive()
}

export async function setRotationInterval(platform: Platform, seconds: number) {
  const clamped = Math.max(10, Math.min(600, Math.round(seconds)))
  const minutes = clamped / 60

  await platform.setWallpaperSettings?.({
    folder: rotation().folder,
    folders: rotation().folders,
    order: rotation().order,
    intervalMinutes: minutes,
  })
  setRotation({ ...rotation(), intervalMinutes: minutes })

  if (hasFolders()) startTimer(platform, minutes)
}

// The order in which photos are picked from the folders: shuffled, by file name, or animated first.
export async function setWallpaperOrder(platform: Platform, order: WallpaperOrder) {
  await platform.setWallpaperSettings?.({
    folder: rotation().folder,
    folders: rotation().folders,
    intervalMinutes: rotation().intervalMinutes,
    order,
  })

  setRotation({ ...rotation(), order })

  if (hasFolders()) await nextWallpaper(platform)
}

function hasFolders() {
  return Boolean(rotation().folder) || (rotation().folders?.length ?? 0) > 0
}

// Adds a folder to the rotation (keeping the first one in `folder` for older readers).
export async function addWallpaperFolder(platform: Platform, folder: string) {
  const folders = [...new Set([...(rotation().folders ?? []), folder])]

  await platform.setWallpaperSettings?.({
    folder: folders[0],
    folders,
    order: rotation().order,
    intervalMinutes: rotation().intervalMinutes ?? 2,
  })

  setRotation({ folder: folders[0], folders, order: rotation().order, intervalMinutes: rotation().intervalMinutes ?? 2 })

  await nextWallpaper(platform)
  startTimer(platform, rotation().intervalMinutes ?? 2)
}

// Removes one folder; with none left, the manual photo comes back.
export async function removeWallpaperFolder(platform: Platform, folder: string) {
  const folders = (rotation().folders ?? []).filter((item) => item !== folder)

  if (folders.length === 0) return setWallpaperFolder(platform, "")

  await platform.setWallpaperSettings?.({
    folder: folders[0],
    folders,
    order: rotation().order,
    intervalMinutes: rotation().intervalMinutes ?? 2,
  })

  setRotation({ folder: folders[0], folders, order: rotation().order, intervalMinutes: rotation().intervalMinutes ?? 2 })
}

export function stopRotation() {
  if (timer) clearInterval(timer)
  timer = undefined
}

function startTimer(platform: Platform, minutes: number) {
  stopRotation()

  if (!minutes || minutes <= 0) return

  timer = setInterval(() => void nextWallpaper(platform), minutes * 60_000)
}

export async function initWallpaper(platform: Platform) {
  if (!platform.wallpaperSettings) return

  const settings = await platform.wallpaperSettings()

  setRotation(settings)

  if (!settings.folder && !(settings.folders?.length ?? 0)) return

  await nextWallpaper(platform)

  startTimer(platform, settings.intervalMinutes ?? 2)
}

export async function setWallpaperFolder(platform: Platform, folder: string) {
  const folders = folder ? [folder] : []

  await platform.setWallpaperSettings?.({ folder: folder || undefined, folders, intervalMinutes: 2 })

  setRotation({ folder: folder || undefined, folders, intervalMinutes: 2 })

  if (!folder) {
    stopRotation()
    setRotating(null)
    setAnimation(undefined)
    applyDom(manual())

    return
  }

  await nextWallpaper(platform)

  startTimer(platform, 2)
}

// Same behaviour as the kitty script's shortcut: Ctrl+Alt+W picks another photo now.
export function installWallpaperShortcut(platform: Platform) {
  const onKey = (event: KeyboardEvent) => {
    if (!event.ctrlKey || !event.altKey || event.key.toLowerCase() !== "w") return
    event.preventDefault()

    void nextWallpaper(platform)
  }

  window.addEventListener("keydown", onKey)

  return () => window.removeEventListener("keydown", onKey)
}

type ShrinkResult = { ok: true; dataUrl: string; mime: string } | { ok: false; message: string }

// Decoding a photo and re-encoding it as JPEG is the expensive part; it runs in a worker so the interface keeps
// responding while a wallpaper is picked. A browser without module workers falls back to the inline path.
function shrinkInWorker(file: File) {
  let worker: Worker

  try {
    worker = new Worker(new URL("./wallpaper.worker.ts", import.meta.url), { type: "module" })
  } catch {
    return Promise.resolve(undefined)
  }

  return new Promise<ShrinkResult>((resolve) => {
    // SAFETY: the worker only posts ShrinkResult values; it is the sole sender on this channel.
    worker.onmessage = (event) => resolve(event.data as ShrinkResult)
    worker.onerror = () => resolve({ ok: false, message: "wallpaper worker failed" })
    worker.postMessage(file)
  }).finally(() => worker.terminate())
}

// A photo of a few MB does not fit in localStorage: shrink it to a screen-sized JPEG first.
async function toDataUrl(file: File) {
  const shrunk = await shrinkInWorker(file)

  if (shrunk?.ok) return shrunk.dataUrl

  const bitmap = await createImageBitmap(file)

  try {
    const max = 1920
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")

    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))

    const context = canvas.getContext("2d")

    if (!context) throw new Error("canvas 2d indisponível")

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    return canvas.toDataURL("image/jpeg", 0.82)
  } finally {
    // A full-resolution decoded photo is tens of MB; release it once it has been drawn.
    bitmap.close()
  }
}

export async function chooseWallpaper(platform: Platform) {
  if (platform.openAttachmentPickerDialog) {
    await platform.openAttachmentPickerDialog(
      { title: "Imagem de fundo", extensions: ["png", "jpg", "jpeg", "webp", "gif"] },
      async (file) => setWallpaper(await toDataUrl(file)),
    )

    return
  }

  const input = document.createElement("input")

  input.type = "file"
  input.accept = "image/*"
  input.onchange = async () => {
    const file = input.files?.[0]

    if (file) setWallpaper(await toDataUrl(file))
  }

  input.click()
}
