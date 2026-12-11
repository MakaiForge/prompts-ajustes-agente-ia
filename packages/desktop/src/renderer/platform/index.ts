import type { Platform } from "@opencode/app/desktop"
import type { ElectronAPI } from "../api-types"
import { setPinchZoomEnabled, setZoomLevel, webviewZoom, zoomLevel } from "../window/zoom"
import { windowFullscreen } from "../window/fullscreen"
import { DragCancelEvent } from "../../shared/ipc-transport"
import { createPluginBridge } from "../plugins"
import { onDeepLinks } from "../startup/deep-links"
import { createDesktopFiles } from "./files"
import { createDesktopMenuAction } from "./menu"
import { createDesktopNotify } from "./notifications"
import { createDesktopStorage } from "./storage"

export type DesktopWindowState = {
  id: string
  version: string
}

export function createDesktopPlatform(api: ElectronAPI, windowState: DesktopWindowState): Platform {
  const os = desktopOS()

  return {
    platform: "desktop",
    os,
    version: windowState.version,
    windowID: windowState.id,
    ...createDesktopFiles(api, os),
    ...createDesktopStorage(api),
    exportDebugLogs: () => api.exportDebugLogs(),
    opencode2ApiCredentials: () => api.opencode2ApiCredentials(),
    opencode2ApiDiagnose: () => api.opencode2ApiDiagnose(),
    opencode2ApiRecover: () => api.opencode2ApiRecover(),
    setOpenCode2ApiPassword: (password) => api.setOpenCode2ApiPassword(password),
    openCode2ApiSnapshot: () => api.openCode2ApiSnapshot(),
    bootstrapStatus: () => api.bootstrapStatus(),
    agentLabStatus: (cwd?: string) => api.agentLabStatus(cwd),
    doctorStatus: () => api.doctorStatus(),
    updateCenterStatus: () => api.updateCenterStatus(),
    updateCenterCheck: (input) => api.updateCenterCheck(input),
    updateCenterApplyPack: (input) => api.updateCenterApplyPack(input),
    agentLabFetch: (input) => api.agentLabFetch(input),
    agentLabPull: (input) => api.agentLabPull(input),
    agentLabPush: (input) => api.agentLabPush(input),
    wallpaperSettings: () => api.wallpaperSettings(),
    setWallpaperSettings: (settings) => api.setWallpaperSettings(settings),
    nextWallpaper: () => api.nextWallpaper(),
    windowOpacity: () => api.windowOpacity(),
    setWindowOpacity: (value) => api.setWindowOpacity(value),
    transcribeAudio: (data, mime) => api.transcribeAudio(data, mime),
    speak: (text, voice) => api.speak(text, voice),
    voiceOptions: () => api.voiceOptions(),
    setForceFocus: (enabled) => api.setForceFocus(enabled),
    recordFatalRendererError: (error) => api.recordFatalRendererError(error),
    restart: async () => api.relaunch(),
    ...createDesktopNotify(api, os),
    onSystemResume: (callback) => api.onSystemResumed(callback),
    requestAttention: () => api.requestAttention(),
    fetch: (input, init) => {
      if (input instanceof Request) return fetch(input)

      return fetch(input, init)
    },
    webviewZoom,
    zoomLevel,
    setZoomLevel,
    windowFullscreen,
    requestMicrophone: () => api.requestMicrophone(),
    setVoiceCallActive: (active) => api.setVoiceCallActive(active),
    setTrafficLightsPosition: (position) => api.setTrafficLightsPosition(position),
    getPinchZoomEnabled: () => api.getPinchZoomEnabled(),
    setPinchZoomEnabled,
    getSpellcheckEnabled: () => api.getSpellcheckEnabled(),
    setSpellcheckEnabled: (enabled) => api.setSpellcheckEnabled(enabled),
    getSmoothScrollingEnabled: () => api.getSmoothScrollingEnabled(),
    setSmoothScrollingEnabled: (enabled) => api.setSmoothScrollingEnabled(enabled),
    onDeepLinks,
    onDragCancel: (callback) => {
      window.addEventListener(DragCancelEvent, callback)

      return () => window.removeEventListener(DragCancelEvent, callback)
    },
    runDesktopMenuAction: createDesktopMenuAction(api),
    checkAppExists: async (appName) => {
      return api.checkAppExists(appName)
    },
    plugins: createPluginBridge(),
  }
}

function desktopOS() {
  if (navigator.userAgent.includes("Mac")) return "macos"

  if (navigator.userAgent.includes("Windows")) return "windows"

  if (navigator.userAgent.includes("Linux")) return "linux"

  return undefined
}
