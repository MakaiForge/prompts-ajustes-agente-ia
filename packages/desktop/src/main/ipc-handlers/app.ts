import { BrowserWindow } from "electron"
import { parseDesktopNativeBundle } from "@opencode/app/i18n/desktop-native"
import { Effect } from "effect"
import { execFile, execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { readdirSync } from "node:fs"
import { promisify } from "node:util"
import { createConnection } from "node:net"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { DesktopCli } from "../service/desktop-cli"
import { AppRpcs } from "../../shared/ipc-rpc"
import { checkAppExists, resolveAppPath } from "../files/apps"
import { setForceFocus } from "../native/debug"
import { DesktopLogging, scoped } from "../native/logging"
import { getSmoothScrollingEnabled, setSmoothScrollingEnabled } from "../native/smooth-scrolling"
import { getSpellcheckEnabled, setSpellcheckEnabled } from "../native/spellcheck"
import { setNativeTranslations } from "../native/translations"
import { IpcPortHandoff } from "../ipc-transport"
import { ApplicationLifecycle } from "../lifecycle"
import { finishFirstLaunchOnboarding, isFirstLaunchOnboardingPending } from "../lifecycle/onboarding"
import { BackgroundService } from "../service/background-service"
import { SidecarCredentials } from "../service/sidecar-credentials"
import { getWindowID, setBackgroundColor } from "../windows"
import { sender } from "./context"

export const appHandlers = AppRpcs.toLayer(
  Effect.gen(function* () {
    const handoff = yield* IpcPortHandoff
    const lifecycle = yield* ApplicationLifecycle.Service
    const background = yield* BackgroundService.Service
    const logging = yield* DesktopLogging.Service
    const desktopCli = yield* DesktopCli.Service

    return AppRpcs.of({
      AppAwaitInitialization: () => background.connection.pipe(Effect.map(SidecarCredentials.ready)),
      AppReconnectService: () => background.reconnect.pipe(Effect.map(SidecarCredentials.ready)),
      AppReadyDeepLinks: (_request, context) =>
        Effect.sync(() => {
          const contents = sender(handoff, context)
          const win = BrowserWindow.fromWebContents(contents)
          // Only an app window's own renderer receives deep links, not one embedded in it.
          const id = win?.webContents === contents ? getWindowID(win) : undefined

          if (id) lifecycle.deepLinks.ready(id, context.client.id)
        }),
      AppAcknowledgeDeepLinks: ({ attempt }, context) =>
        Effect.sync(() => lifecycle.deepLinks.acknowledge(context.client.id, attempt)),
      AppIsFirstLaunchOnboardingPending: isFirstLaunchOnboardingPending,
      AppFinishFirstLaunchOnboarding: ({ createDefaultProject }) =>
        finishFirstLaunchOnboarding(createDefaultProject).pipe(Effect.orDie),
      AppCheckAppExists: ({ appName }) => checkAppExists(appName).pipe(Effect.orDie),
      AppResolveAppPath: ({ appName }) => resolveAppPath(appName).pipe(Effect.orDie),
      AppSetBackgroundColor: ({ color }) => Effect.sync(() => setBackgroundColor(color)),
      AppGetSpellcheckEnabled: () => Effect.sync(getSpellcheckEnabled),
      AppSetSpellcheckEnabled: ({ enabled }) => Effect.sync(() => setSpellcheckEnabled(enabled)),
      AppGetSmoothScrollingEnabled: () => Effect.sync(getSmoothScrollingEnabled),
      AppSetSmoothScrollingEnabled: ({ enabled }) => Effect.sync(() => setSmoothScrollingEnabled(enabled)),
      AppExportDebugLogs: () => logging.exportDebug,
      AppSetForceFocus: ({ enabled }, context) => promise(() => setForceFocus(sender(handoff, context), enabled)),
      AppRecordFatalRendererError: ({ error }) =>
        scoped("renderer", Effect.logError("fatal renderer error", { ...error })),
      AppSetNativeTranslations: ({ value }, context) =>
        Effect.sync(() => {
          const contents = sender(handoff, context)
          const win = BrowserWindow.fromWebContents(contents)

          if (!win || win.isDestroyed() || win.webContents !== contents) {
            throw new Error("Invalid native translation sender")
          }

          const bundle = parseDesktopNativeBundle(value)

          if (!bundle) throw new Error("Invalid native translation bundle")

          // An installed menu rebuilds through the translation listener in `ipc.ts`.
          setNativeTranslations(bundle)
        }),
      AppOpenCode2ApiCredentials: () =>
        Effect.tryPromise(async () => {
          try {
            const info = JSON.parse(await readFile(join(dataHome(), "opencode2api", "connection.json"), "utf8"))
            return {
              webui: typeof info.webui === "string" ? info.webui : "http://127.0.0.1:8081",
              username: typeof info.webui_user === "string" ? info.webui_user : "admin",
              password: typeof info.webui_password === "string" ? info.webui_password : undefined,
            }
          } catch {
            return null
          }
        }).pipe(Effect.orDie),
      AppBootstrapStatus: () =>
        Effect.tryPromise(async () => {
          const data = dataHome()
          const state = await readFile(join(data, "state", "bootstrap.json"), "utf8")
            .then((raw) => JSON.parse(raw))
            .catch(() => undefined)
          const raw = (state?.components ?? {}) as Record<string, { ok?: boolean; detail?: string }>
          const components = Object.entries(raw).map(([id, component]) => ({
            id,
            ok: component?.ok === true,
            detail: typeof component?.detail === "string" ? component.detail : undefined,
          }))
          const exists = (file: string) => access(file).then(() => true, () => false)
          const files = {
            opencode2apiBin: await exists(join(data, "bin", process.platform === "win32" ? "opencode2api.exe" : "opencode2api")),
            opencode2apiConfig: await exists(join(data, "opencode2api", "config.json")),
            opencode2apiConnection: await exists(join(data, "opencode2api", "connection.json")),
          }
          const gatewayRunning = await new Promise<boolean>((resolve) => {
            const socket = createConnection({ host: "127.0.0.1", port: 8080 })
            const done = (value: boolean) => {
              socket.destroy()
              resolve(value)
            }
            socket.once("connect", () => done(true))
            socket.once("error", () => done(false))
            setTimeout(() => done(false), 500).unref()
          })
          return {
            dataHome: data,
            components,
            files,
            gatewayRunning,
            allOk:
              components.length > 0 &&
              components.every((component) => component.ok) &&
              files.opencode2apiBin &&
              files.opencode2apiConfig &&
              files.opencode2apiConnection &&
              gatewayRunning,
          }
        }).pipe(Effect.orDie),
      AppSetOpenCode2ApiPassword: ({ password }) =>
        desktopCli.run(["opencode2api", "password", "--set", password]).pipe(Effect.orDie, Effect.asVoid),
      AppWallpaperSettings: () => Effect.tryPromise(readWallpaperSettings).pipe(Effect.orDie),
      AppSetWallpaperSettings: ({ folder, intervalMinutes }) =>
        Effect.tryPromise(async () => {
          const current = await readWallpaperSettings()
          const next = {
            ...current,
            ...(folder === undefined ? {} : { folder }),
            ...(intervalMinutes === undefined ? {} : { intervalMinutes }),
          }
          await mkdir(configHome(), { recursive: true })
          await writeFile(join(configHome(), "wallpaper.json"), JSON.stringify(next, null, 2) + "\n", "utf8")
        }).pipe(Effect.orDie),
      AppSpeak: ({ text, voice }) =>
        Effect.tryPromise(async () => {
          stopSpeaking()
          if (!text.trim()) return null
          const chosen = voice ?? (await readTtsVoice())
          if (voice) await writeTtsVoice(voice)
          const tts = ttsDirectory()
          const piper = piperBinary(tts)
          const model = voiceModel(tts, chosen)
          if (!piper || !existsSync(piper) || !model || !existsSync(model)) return `TTS não encontrado em ${tts}`
          const directory = await mkdtemp(join(tmpdir(), "makai-tts-"))
          const wav = join(directory, "speech.wav")
          await new Promise<void>((resolve, reject) => {
            const child = execFile(piper, ["--model", model, "--output_file", wav], { windowsHide: true }, (error) =>
              error ? reject(error) : resolve(),
            )
            child.stdin?.end(text)
          })
          const player = audioPlayer()
          if (!player) return "Nenhum reprodutor de áudio encontrado"
          const args = player === "ffplay" ? ["-nodisp", "-autoexit", "-loglevel", "quiet", wav] : [wav]
          const playback = execFile(player, args, { windowsHide: true }, () => {
            rm(directory, { recursive: true, force: true }).catch(() => undefined)
          })
          speaking = playback
          return null
        }).pipe(Effect.orDie),
      AppVoiceOptions: () =>
        Effect.tryPromise(async () => ({ voices: availableVoices(ttsDirectory()), selected: await readTtsVoice() })).pipe(
          Effect.orDie,
        ),
      AppTranscribeAudio: ({ data, mime }) =>
        Effect.tryPromise(async () => {
          const directory = await mkdtemp(join(tmpdir(), "makai-stt-"))
          const extension = mime.includes("wav") ? ".wav" : mime.includes("ogg") ? ".ogg" : mime.includes("mp4") ? ".m4a" : ".webm"
          const input = join(directory, `audio${extension}`)
          const wav = join(directory, "audio.wav")
          try {
            await writeFile(input, data)
            const ffmpeg = existsSync(join(dataHome(), "bin", "ffmpeg")) ? join(dataHome(), "bin", "ffmpeg") : "ffmpeg"
            await execFileAsync(ffmpeg, ["-y", "-i", input, "-ar", "16000", "-ac", "1", wav], { windowsHide: true })
            const stt = sttDirectory()
            const binary = process.env.MAKAICODE_WHISPER_BIN ?? join(stt, "whisper-cli")
            const model = process.env.MAKAICODE_WHISPER_MODEL ?? join(stt, "ggml-small.bin")
            if (!existsSync(binary) || !existsSync(model)) throw new Error(`Whisper local não encontrado em ${stt}`)
            const output = join(directory, "out")
            await execFileAsync(
              binary,
              [
                "--model", model,
                "--file", wav,
                "--language", process.env.MAKAICODE_WHISPER_LANG ?? "pt",
                "--output-txt",
                "--output-file", output,
                "--no-timestamps",
                "--no-prints",
                "--threads", "4",
              ],
              { windowsHide: true },
            )
            const text = await readFile(`${output}.txt`, "utf8")
            return text.replace(/\[[^\]]+\]/g, " ").replace(/\s+/g, " ").trim()
          } finally {
            await rm(directory, { recursive: true, force: true })
          }
        }).pipe(Effect.orDie),
      AppNextWallpaper: () =>
        Effect.tryPromise(async () => {
          const { folder } = await readWallpaperSettings()
          if (!folder) return null
          const entries = (await readdir(folder)).filter((name) => WALLPAPER_EXTENSIONS.test(name))
          if (entries.length === 0) return null
          const name = entries[Math.floor(Math.random() * entries.length)]
          const data = await readFile(join(folder, name))
          return { name, data: new Uint8Array(data) }
        }).pipe(Effect.orDie),
      AppRelaunch: () => Effect.sync(lifecycle.relaunch),
    })
  }),
)

function dataHome() {
  return process.env.MAKAICODE_DATA_DIR ?? join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "makai")
}

function configHome() {
  return (
    process.env.MAKAICODE_CONFIG_DIR ??
    process.env.OPENCODE_CONFIG_DIR ??
    join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "makai")
  )
}

const WALLPAPER_EXTENSIONS = /\.(png|jpe?g|webp|gif|bmp)$/i
const execFileAsync = promisify(execFile)

let speaking: { kill: () => void } | undefined

function stopSpeaking() {
  speaking?.kill()
  speaking = undefined
}

// Local text-to-speech. Nothing here may depend on a specific user's home layout: every path
// comes from an env override or the standard XDG data dir, so the same code works for any user,
// and on Linux, macOS and Windows once the piper assets are shipped next to the other tools.
function ttsDirectory() {
  const candidates = [
    process.env.MAKAICODE_TTS_DIR,
    join(dataHome(), "tts"),
    join(dataHome(), "tools", "tts"),
  ].filter((value): value is string => Boolean(value))
  for (const candidate of candidates) {
    if (piperBinary(candidate) || hasVoiceModel(candidate)) return candidate
  }
  return candidates[0]
}

// The piper executable ships either as a venv entry point or a plain binary; prefer a real file.
function piperBinary(tts: string) {
  if (process.env.MAKAICODE_TTS_PIPER) return process.env.MAKAICODE_TTS_PIPER
  return [join(tts, "piper-venv", "bin", "piper"), join(tts, "piper", "piper")].find((path) => existsSync(path))
}

function hasVoiceModel(tts: string) {
  try {
    return readdirSync(tts).some((name) => name.endsWith(".onnx"))
  } catch {
    return false
  }
}

// Every *.onnx in the tts directory is a selectable voice, so a new voice only needs to be dropped
// in, with no code change. Labels are built from the file name (never a user's own folder):
//   <lang>-<name>-<quality>  ->  "Português (BR) · Faber · média"
// Piper has no gender metadata, so gender is only shown when the voice name says it.
const VOICE_LANGUAGES: Record<string, string> = {
  pt_BR: "Português (BR)",
  pt_PT: "Português (PT)",
  en_US: "Inglês (EUA)",
  en_GB: "Inglês (UK)",
  es_ES: "Espanhol",
  es_MX: "Espanhol (MX)",
  fr_FR: "Francês",
  de_DE: "Alemão",
  it_IT: "Italiano",
  ru_RU: "Russo",
  ar_SA: "Árabe",
  zh_CN: "Chinês",
  ja_JP: "Japonês",
  ko_KR: "Coreano",
  hi_IN: "Hindi",
  nl_NL: "Holandês",
  pl_PL: "Polonês",
  tr_TR: "Turco",
  sv_SE: "Sueco",
  uk_UA: "Ucraniano",
  vi_VN: "Vietnamita",
}
const VOICE_QUALITIES: Record<string, string> = { low: "rápida", medium: "média", high: "alta" }

function voiceLabel(id: string) {
  const [language, name, quality] = id.split("-")
  const languageName = VOICE_LANGUAGES[language] ?? language.replace("_", " ")
  const speaker = name ? name.charAt(0).toUpperCase() + name.slice(1) : ""
  const gender = /fem/i.test(id) ? " (feminina)" : /(masc|male)/i.test(id) ? " (masculina)" : ""
  const speed = quality ? VOICE_QUALITIES[quality] ?? quality : ""
  return [languageName, speaker + gender, speed].filter(Boolean).join(" · ")
}

function availableVoices(tts: string) {
  let files: string[] = []
  try {
    files = readdirSync(tts).filter((name) => name.endsWith(".onnx"))
  } catch {
    return []
  }
  return files.map((name) => {
    const id = name.replace(/\.onnx$/, "")
    return { id, label: voiceLabel(id) }
  })
}

function voiceModel(tts: string, id: string) {
  if (process.env.MAKAICODE_TTS_MODEL) return process.env.MAKAICODE_TTS_MODEL
  const candidate = join(tts, `${id}.onnx`)
  return existsSync(candidate) ? candidate : undefined
}

async function readTtsVoice() {
  const voices = availableVoices(ttsDirectory())
  try {
    const raw = JSON.parse(await readFile(join(configHome(), "tts.json"), "utf8"))
    if (typeof raw.voice === "string" && voices.some((voice) => voice.id === raw.voice)) return raw.voice
  } catch {}
  return process.env.MAKAICODE_TTS_VOICE ?? voices[0]?.id ?? "pt_BR-faber-medium"
}

async function writeTtsVoice(voice: string) {
  try {
    await mkdir(configHome(), { recursive: true })
    await writeFile(join(configHome(), "tts.json"), JSON.stringify({ voice }, null, 2) + "\n", "utf8")
  } catch {}
}

// Pick whichever system player is installed; ffplay is the cross-platform fallback (Windows/macOS).
function audioPlayer() {
  return ["paplay", "pw-play", "aplay", "afplay", "ffplay"].find((name) => {
    try {
      execFileSync(process.platform === "win32" ? "where" : "which", [name], { stdio: "ignore" })
      return true
    } catch {
      return false
    }
  })
}

function sttDirectory() {
  const candidates = [
    process.env.MAKAICODE_STT_DIR,
    join(dataHome(), "stt"),
    join(homedir(), ".local", "share", "makai", "tools", "stt"),
  ].filter((value): value is string => Boolean(value))
  for (const candidate of candidates) {
    if (existsSync(join(candidate, "whisper-cli"))) return candidate
  }
  return candidates[0]
}

async function readWallpaperSettings() {
  try {
    const raw = JSON.parse(await readFile(join(configHome(), "wallpaper.json"), "utf8"))
    return {
      folder: typeof raw.folder === "string" ? raw.folder : undefined,
      intervalMinutes: typeof raw.intervalMinutes === "number" ? raw.intervalMinutes : undefined,
    }
  } catch {
    return {}
  }
}

function promise<A>(evaluate: () => A | Promise<A>) {
  return Effect.tryPromise(async () => evaluate()).pipe(Effect.orDie)
}
