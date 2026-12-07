import { createSignal } from "solid-js"
import type { Platform } from "@/runtime/platform/platform"
import "./wallpaper.css"

const KEY = "makai.wallpaper.v1"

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
const [rotation, setRotation] = createSignal<{ folder?: string; intervalMinutes?: number }>({})

const wallpaper = () => rotating() ?? manual()

let objectUrl: string | undefined
let timer: ReturnType<typeof setInterval> | undefined

function applyDom(value: string | null) {
  try {
    if (value) document.documentElement.dataset.makaiWallpaper = ""
    else delete document.documentElement.dataset.makaiWallpaper
  } catch {}
}

applyDom(stored())

export { rotation, wallpaper }

export function setWallpaper(value: string | null) {
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch {}
  setManual(value)
  if (!rotating()) applyDom(value)
}

function mime(name: string) {
  const extension = name.split(".").pop()?.toLowerCase()
  if (extension === "png") return "image/png"
  if (extension === "webp") return "image/webp"
  if (extension === "gif") return "image/gif"
  return "image/jpeg"
}

export async function nextWallpaper(platform: Platform) {
  const next = await platform.nextWallpaper?.()
  if (!next) return
  const url = URL.createObjectURL(new Blob([next.data], { type: mime(next.name) }))
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = url
  setRotating(url)
  applyDom(url)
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
  if (!settings.folder) return
  await nextWallpaper(platform)
  startTimer(platform, settings.intervalMinutes ?? 2)
}

export async function setWallpaperFolder(platform: Platform, folder: string) {
  await platform.setWallpaperSettings?.({ folder, intervalMinutes: 2 })
  setRotation({ folder, intervalMinutes: 2 })
  if (!folder) {
    stopRotation()
    setRotating(null)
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

// A photo of a few MB does not fit in localStorage: shrink it to a screen-sized JPEG first.
async function toDataUrl(file: File) {
  const bitmap = await createImageBitmap(file)
  const max = 1920
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("canvas 2d indisponível")
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", 0.82)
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
