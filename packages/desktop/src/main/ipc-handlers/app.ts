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
import { getStore } from "../storage/store"
import { WINDOW_OPACITY_KEY } from "../storage/keys"
import { storedWindowOpacity } from "../windows/defaults"
import {
  collectWallpapers,
  decodeWallpaperCache,
  encodeWallpaperCache,
  pickWallpaper,
  type WallpaperCache,
  type WallpaperCursor,
} from "./wallpaper-order"

// The rotation keeps its place between picks, so "name"/"animated-first" walk the list instead of
// returning the first file forever. Reset when the folders change.
let wallpaperCursor: WallpaperCursor = { index: 0 }

// The last scan, kept in memory and saved to disk: a folder with hundreds of thousands of photos is
// walked ONCE, when the folders are chosen, not on every swap.
const wallpaperCache: { current?: WallpaperCache; scanning?: Promise<WallpaperCache> } = {}

function wallpaperCacheFile() {
  return join(configHome(), "wallpaper-cache.json")
}

async function readWallpaperCache(folders: readonly string[]): Promise<WallpaperCache | undefined> {
  if (wallpaperCache.current) return wallpaperCache.current

  try {
    const cache = decodeWallpaperCache(await readFile(wallpaperCacheFile(), "utf8"))
    // A cached scan for different folders is stale: the user chose another set.
    if (cache && cache.folders.join("\0") === folders.join("\0")) return (wallpaperCache.current = cache)
  } catch {}

  return undefined
}

// One scan at a time: the interval and Ctrl+Alt+W can ask while the first walk is still running.
function scanWallpapers(folders: readonly string[]): Promise<WallpaperCache> {
  if (wallpaperCache.scanning) return wallpaperCache.scanning

  wallpaperCache.scanning = (async () => {
    const entries = await collectWallpapers(folders, (directory) => readdir(directory, { withFileTypes: true }))
    const cache = { folders: [...folders], entries }
    wallpaperCache.current = cache
    await mkdir(configHome(), { recursive: true })
    await writeFile(wallpaperCacheFile(), encodeWallpaperCache(folders, entries), "utf8")

    return cache
  })().finally(() => {
    wallpaperCache.scanning = undefined
  })

  return wallpaperCache.scanning
}
import { sender } from "./context"

// The renderer must never receive gateway secrets. The admin API already masks
// them, but this file reads config.json from disk, so strip secret-looking
// fields before the snapshot crosses the IPC boundary.
const SECRET_KEY = /pass(word)?|secret|token|authorization|cookie|server_key|zen_key|go_key|api_key|oauth/i

function redactConfig(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map((item) => redactConfig(item, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(key) && (typeof inner === "string" || Array.isArray(inner))) out[key] = "••••••"
    else out[key] = redactConfig(inner, depth + 1)
  }
  return out
}

function redactLogLine(line: string) {
  return line
    .replace(/makai-[a-f0-9]{8,}/gi, "makai-••••")
    .replace(/sk-[A-Za-z0-9._-]{8,}/g, "sk-••••")
    .replace(/("?(?:password|token|secret|api[_-]?key)"?\s*[:=]\s*")[^"]*"/gi, '$1••••"')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1••••")
}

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
            // The WebUI password is never sent to the renderer; it lives only in
            // connection.json (0600) and the admin client reads it in the CLI or
            // main process.
            return {
              webui: typeof info.webui === "string" ? info.webui : "http://127.0.0.1:9091",
              username: typeof info.webui_user === "string" ? info.webui_user : "admin",
            }
          } catch {
            return null
          }
        }).pipe(Effect.orDie),
      AppOpenCode2ApiDiagnose: () =>
        desktopCli.run(["opencode2api", "diagnose"]).pipe(
          Effect.map((out) => {
            try {
              const d = JSON.parse(out)
              return {
                running: d.running === true,
                api: typeof d.api === "string" ? d.api : "",
                listen: typeof d.listen === "string" ? d.listen : "",
                webui: typeof d.webui === "string" ? d.webui : undefined,
                webuiRunning: d.webuiRunning === true,
                auth: typeof d.auth === "string" ? d.auth : "unknown",
                models: typeof d.models === "number" ? d.models : 0,
                config: typeof d.config === "string" ? d.config : "",
                anonymous: d.anonymous === true,
                hasZenKey: d.hasZenKey === true,
                hasGoKey: d.hasGoKey === true,
              }
            } catch {
              return null
            }
          }),
          Effect.catch(() => Effect.succeed(null)),
        ),
      AppOpenCode2ApiRecover: () =>
        desktopCli.run(["opencode2api", "recover"]).pipe(
          Effect.map((out) => {
            try {
              const r = JSON.parse(out)
              const d = r?.diagnosis ?? {}
              return {
                running: d.running === true,
                api: typeof d.api === "string" ? d.api : "",
                listen: typeof d.listen === "string" ? d.listen : "",
                webui: typeof d.webui === "string" ? d.webui : undefined,
                webuiRunning: d.webuiRunning === true,
                auth: typeof d.auth === "string" ? d.auth : "unknown",
                models: typeof d.models === "number" ? d.models : 0,
                config: typeof d.config === "string" ? d.config : "",
                anonymous: d.anonymous === true,
                hasZenKey: d.hasZenKey === true,
                hasGoKey: d.hasGoKey === true,
                ok: r?.ok === true,
                restarted: r?.restarted === true,
              }
            } catch {
              return null
            }
          }),
          Effect.catch(() => Effect.succeed(null)),
        ),
      AppOpenCode2ApiAdmin: ({ verb, password, json, after, limit, url, id, name, value, enabled, group, model, plan, manual, acknowledgePayg, organizationID }) =>
        desktopCli
          .run(
            [
              "opencode2api",
              "admin",
              verb ?? "snapshot",
              ...(json === false ? [] : ["--json"]),
              ...(after ? ["--after", after] : []),
              ...(limit ? ["--limit", limit] : []),
              ...(url ? ["--url", url] : []),
              ...(id ? ["--id", id] : []),
              ...(name ? ["--name", name] : []),
              ...(value ? ["--value", value] : []),
              ...(enabled !== undefined ? ["--enabled", String(enabled)] : []),
              ...(group ? ["--group", group] : []),
              ...(model ? ["--model", model] : []),
              ...(plan ? ["--plan", plan] : []),
              ...(manual !== undefined ? ["--manual", String(manual)] : []),
              ...(acknowledgePayg === true ? ["--acknowledge-payg"] : []),
              ...(organizationID ? ["--organization-id", organizationID] : []),
            ],
            password ? { MAKAICODE_OPENCODE2API_ADMIN_PASSWORD: password } : undefined,
          )
          .pipe(
            Effect.map((out) => {
              try {
                return JSON.parse(out)
              } catch {
                return { ok: false, message: out }
              }
            }),
            Effect.catch((error) => {
              const stderr = (error as { stderr?: string })?.stderr
              const message = stderr?.trim() || String(error)
              return Effect.succeed({ ok: false, message })
            }),
          ),
      AppOpenCode2ApiIdleTime: ({ ms }) =>
        Effect.tryPromise(async () => {
          const dir = join(dataHome(), "opencode2api")
          const file = join(dir, "presence.json")
          if (typeof ms === "number" && Number.isFinite(ms) && ms >= 0) {
            await mkdir(dir, { recursive: true })
            const tmp = file + ".tmp"
            await writeFile(tmp, JSON.stringify({ idleMs: Math.floor(ms), updatedAt: new Date().toISOString() }, null, 2) + "\n")
            await rename(tmp, file)
            return { ok: true, idleMs: Math.floor(ms) }
          }
          const raw = await readFile(file, "utf8").then((t) => JSON.parse(t)).catch(() => undefined) as any
          const idleMs = typeof raw?.idleMs === "number" ? raw.idleMs : 180000
          return { ok: true, idleMs }
        }).pipe(Effect.orDie),
      AppBootstrapStatus: () =>
        Effect.tryPromise(async () => {
          const data = dataHome()
          const state = await readFile(join(data, "state", "bootstrap.json"), "utf8")
            .then((raw) => JSON.parse(raw))
            .catch(() => undefined)
          const progress = await readFile(join(data, "state", "bootstrap-progress.json"), "utf8")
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
            const socket = createConnection({ host: "127.0.0.1", port: 9090 })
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
            progress: progress && typeof progress === "object" ? {
              type: typeof progress.type === "string" ? progress.type : undefined,
              phase: typeof progress.phase === "string" ? progress.phase : undefined,
              component: typeof progress.component === "string" ? progress.component : undefined,
              status: typeof progress.status === "string" ? progress.status : undefined,
              message: typeof progress.message === "string" ? progress.message : undefined,
              current: typeof progress.current === "number" ? progress.current : undefined,
              total: typeof progress.total === "number" ? progress.total : undefined,
              percent: typeof progress.percent === "number" ? progress.percent : undefined,
              at: typeof progress.at === "string" ? progress.at : undefined,
            } : undefined,
          }
        }).pipe(Effect.orDie),
      AppAgentLabStatus: ({ cwd }) =>
        desktopCli
          .run(["agent-lab", "status", "--json", ...(cwd ? ["--cwd", cwd] : [])])
          .pipe(
            Effect.map((out) => {
              try {
                return JSON.parse(out)
              } catch {
                return null
              }
            }),
            Effect.catch(() => Effect.succeed(null)),
          ),
      AppDoctorStatus: () =>
        desktopCli.run(["doctor", "--json"]).pipe(
          Effect.map((out) => {
            try {
              return JSON.parse(out)
            } catch {
              return null
            }
          }),
          Effect.catch(() => Effect.succeed(null)),
        ),
      AppUpdateCenterStatus: () =>
        desktopCli.run(["update-center", "status", "--json"]).pipe(
          Effect.map((out) => {
            try {
              return JSON.parse(out)
            } catch {
              return null
            }
          }),
          Effect.catch(() => Effect.succeed(null)),
        ),
      AppUpdateCenterCheck: ({ url }) =>
        desktopCli
          .run(["update-center", "check", ...(url ? ["--url", url] : []), "--json"])
          .pipe(
            Effect.map((out) => { try { return JSON.parse(out) } catch { return { ok: false, message: out } } }),
            Effect.catch((e) => Effect.succeed({ ok: false, message: String(e) })),
          ),
      AppUpdateCenterApplyPack: ({ url, target, confirm }) =>
        desktopCli
          .run(["update-center", "apply-pack", ...(url ? ["--url", url] : []), ...(target ? ["--target", target] : []), ...(confirm ? ["--confirm"] : []), "--json"])
          .pipe(
            Effect.map((out) => { try { return JSON.parse(out) } catch { return { ok: false, message: out } } }),
            Effect.catch((e) => Effect.succeed({ ok: false, message: String(e) })),
          ),
      AppAgentLabFetch: ({ cwd, remote, confirm }) =>
        desktopCli
          .run(["agent-lab", "fetch", remote ?? "origin", ...(cwd ? ["--cwd", cwd] : []), ...(confirm ? ["--confirm"] : []), "--json"])
          .pipe(Effect.map((out) => { try { return JSON.parse(out) } catch { return { ok: false, message: out } } }), Effect.catch((e) => Effect.succeed({ ok: false, message: String(e) }))),
      AppAgentLabPull: ({ cwd, remote, confirm }) =>
        desktopCli
          .run(["agent-lab", "pull", remote ?? "origin", ...(cwd ? ["--cwd", cwd] : []), ...(confirm ? ["--confirm"] : []), "--json"])
          .pipe(Effect.map((out) => { try { return JSON.parse(out) } catch { return { ok: false, message: out } } }), Effect.catch((e) => Effect.succeed({ ok: false, message: String(e) }))),
      AppAgentLabPush: ({ cwd, remote, confirm, setUpstream }) =>
        desktopCli
          .run(["agent-lab", "push", remote ?? "origin", ...(cwd ? ["--cwd", cwd] : []), ...(confirm ? ["--confirm"] : []), ...(setUpstream ? ["--set-upstream"] : []), "--json"])
          .pipe(Effect.map((out) => { try { return JSON.parse(out) } catch { return { ok: false, message: out } } }), Effect.catch((e) => Effect.succeed({ ok: false, message: String(e) }))),
      AppSetOpenCode2ApiPassword: ({ password }) =>
        desktopCli.run(["opencode2api", "password", "--set", password]).pipe(Effect.orDie, Effect.asVoid),
      AppOpenCode2ApiSnapshot: () =>
        Effect.tryPromise(async () => {
          const dir = join(dataHome(), "opencode2api")
          const config = await readFile(join(dir, "config.json"), "utf8")
            .then((raw) => redactConfig(JSON.parse(raw)))
            .catch(() => null)
          const logs = await readFile(join(dir, "opencode2api.out.log"), "utf8")
            .then((raw) => raw.split("\n").filter(Boolean).slice(-200).map(redactLogLine))
            .catch(() => [] as string[])
          return { config, logs }
        }).pipe(Effect.orDie),
      AppWallpaperSettings: () => Effect.tryPromise(readWallpaperSettings).pipe(Effect.orDie),
      AppSetWallpaperSettings: ({ folder, folders, intervalMinutes, order }) =>
        Effect.tryPromise(async () => {
          const current = await readWallpaperSettings()
          const next = {
            ...current,
            ...(folder === undefined ? {} : { folder }),
            ...(folders === undefined ? {} : { folders }),
            ...(intervalMinutes === undefined ? {} : { intervalMinutes }),
            ...(order === undefined ? {} : { order }),
          }
          await mkdir(configHome(), { recursive: true })
          await writeFile(join(configHome(), "wallpaper.json"), JSON.stringify(next, null, 2) + "\n", "utf8")
          // A different folder set starts the rotation from the top and rescans once.
          const changed = folders !== undefined && folders.join("\0") !== current.folders?.join("\0")
          if (changed) {
            wallpaperCursor = { index: 0 }
            wallpaperCache.current = undefined
          }
          if (changed && folders && folders.length > 0) void scanWallpapers(folders)
        }).pipe(Effect.orDie),
      AppSpeak: ({ text, voice }) =>
        Effect.tryPromise(async () => {
          stopSpeaking()
          // An empty text is the renderer's "stop": kill the current playback and start nothing.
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
          // Resolve only when playback ends (or is stopped): the renderer keeps the stop button while
          // this promise is pending, so resolving early hid it while the audio was still playing.
          return await new Promise<string | null>((resolve) => {
            const playback = execFile(player, args, { windowsHide: true }, () => {
              rm(directory, { recursive: true, force: true }).catch(() => undefined)
              if (speaking === playback) speaking = undefined
              resolve(null)
            })
            speaking = playback
          })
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
            const ffmpegName = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
            const ffmpegLocal = join(dataHome(), "bin", ffmpegName)
            const ffmpeg = existsSync(ffmpegLocal) ? ffmpegLocal : (process.env.MAKAICODE_FFMPEG_BIN ?? ffmpegName)
            await execFileAsync(ffmpeg, ["-y", "-i", input, "-ar", "16000", "-ac", "1", wav], { windowsHide: true })
            const stt = sttDirectory()
            const whisperName = process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli"
            const binary = process.env.MAKAICODE_WHISPER_BIN ?? (existsSync(join(stt, whisperName)) ? join(stt, whisperName) : join(stt, "whisper-cli"))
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
          const settings = await readWallpaperSettings()
          const folders = settings.folders?.length ? settings.folders : settings.folder ? [settings.folder] : []
          // Scan once (saved to disk), then pick from the saved list: no re-walk on every swap.
          const cache = (await readWallpaperCache(folders)) ?? (await scanWallpapers(folders))
          if (cache.entries.length === 0) return null
          const picked = pickWallpaper(cache.entries, settings.order ?? "random", wallpaperCursor)
          const data = await readFile(join(picked.folder, picked.name))
          return { name: picked.name, data: new Uint8Array(data) }
        }).pipe(Effect.orDie),
      AppWindowOpacity: () => Effect.sync(() => storedWindowOpacity()),
      AppSetWindowOpacity: ({ value }) =>
        Effect.sync(() => {
          const next = Math.max(0, Math.min(100, Math.round(value)))
          getStore().set(WINDOW_OPACITY_KEY, next)
        }),
      AppRelaunch: () => Effect.sync(lifecycle.relaunch),
    })
  }),
)

function dataHome() {
  if (process.env.MAKAICODE_DATA_DIR) return process.env.MAKAICODE_DATA_DIR
  if (process.platform === "win32") return join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "makai")
  return join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "makai")
}

function configHome() {
  return (
    process.env.MAKAICODE_CONFIG_DIR ??
    process.env.OPENCODE_CONFIG_DIR ??
    join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "makai")
  )
}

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
  const names = process.platform === "win32"
    ? [join(tts, "piper", "piper.exe"), join(tts, "piper.exe"), join(tts, "piper-venv", "Scripts", "piper.exe"), join(tts, "piper", "piper")]
    : [join(tts, "piper-venv", "bin", "piper"), join(tts, "piper", "piper")]
  return names.find((p) => existsSync(p))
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
      folders: Array.isArray(raw.folders) ? raw.folders.filter((v: unknown): v is string => typeof v === "string") : undefined,
      intervalMinutes: typeof raw.intervalMinutes === "number" ? raw.intervalMinutes : undefined,
      order: raw.order === "name" || raw.order === "animated-first" || raw.order === "random" ? raw.order : undefined,
    }
  } catch {
    return {}
  }
}


function promise<A>(evaluate: () => A | Promise<A>) {
  return Effect.tryPromise(async () => evaluate()).pipe(Effect.orDie)
}
