import { app, BrowserWindow, Menu, nativeImage, Tray } from "electron"
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { focusWindow, showWindow } from "../windows/focus"
import { orderedFrames } from "./tray-frames"

// The tray is app-wide: one icon in the notification area, kept referenced so it is not collected.
let tray: Tray | undefined

let animation: ReturnType<typeof setInterval> | undefined

// The frame of the animated tray icon drawn now; the gif is pre-split into PNGs at build time.
let frame = 0

function iconsDir(resourcesRoot: string) {
  return join(resourcesRoot, "icons")
}

function loadFrames(directory: string) {
  if (!existsSync(directory)) return []

  const names = readdirSync(directory)
  return orderedFrames(names).map((name) => join(directory, name))
}

// A tray icon needs one bitmap per frame; the GIF frames are cycled on a timer. With no frames (or on
// a platform that dislikes animation) the static icon stays. Returns the cleanup for the timer.
function animateFrames(trayIcon: Tray, frames: readonly string[], intervalMs = 120) {
  if (frames.length < 2) return () => {}

  const images = frames.map((file) => nativeImage.createFromPath(file))
  animation = setInterval(() => {
    frame = (frame + 1) % images.length
    if (!trayIcon.isDestroyed()) trayIcon.setImage(images[frame])
  }, intervalMs)

  return () => {
    if (animation) clearInterval(animation)
    animation = undefined
  }
}

export type TrayOptions = {
  readonly resourcesRoot: string
  /** The window the tray brings forward; the newest one at the time of the click. */
  readonly window: () => BrowserWindow | null
}

/**
 * Creates the notification-area icon with its menu. Linux (KDE/GNOME with the AppIndicator extension,
 * XFCE, Wayland or X11) and Windows show it in the system tray; macOS shows it in the menu bar. The
 * icon comes from the same resource folder as the window/taskbar icons, so a new logo updates all.
 */
export function installTray(options: TrayOptions) {
  if (tray) return

  const directory = iconsDir(options.resourcesRoot)
  const path = (name: string) => join(directory, name)

  const image = nativeImage.createFromPath(existsSync(path("tray.png")) ? path("tray.png") : path("32x32.png"))

  // macOS draws menu-bar icons as template images (monochrome); the coloured logo reads better at the
  // small size as-is, so it is only marked as template on other platforms when it is transparent.
  tray = new Tray(image)

  const reveal = () => {
    const win = options.window()
    showWindow(win)
    focusWindow(win, app)
  }

  tray.setToolTip("Makai Coder")
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Abrir Makai", click: reveal },
      { type: "separator" },
      { label: "Sair", click: () => app.quit() },
    ]),
  )
  tray.on("click", reveal)

  const frames = loadFrames(path("tray-frames"))

  return animateFrames(tray, frames)
}

export function destroyTray() {
  if (animation) clearInterval(animation)
  animation = undefined
  tray?.destroy()
  tray = undefined
}
