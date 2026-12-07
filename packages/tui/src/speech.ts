import { existsSync } from "node:fs"
import { chmod, mkdir, readdir, rm, stat } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { createSignal } from "solid-js"
import { Global } from "@opencode/util/global"

const AUDIO_MAX_AGE_MS = 24 * 60 * 60 * 1000

/** Sempre na pasta temporaria do sistema (some no reboot), nao no repo/XDG. */
function audioDirectory() {
  if (process.env.MAKAICODE_AUDIO_TMP)
    return path.join(process.env.MAKAICODE_AUDIO_TMP, "makai", "audio")
  const base = process.platform === "win32" || !existsSync("/tmp") ? os.tmpdir() : "/tmp"
  return path.join(base, "makai", "audio")
}

async function pruneAudio(directory: string) {
  try {
    const entries = await readdir(directory)
    const cutoff = Date.now() - AUDIO_MAX_AGE_MS
    await Promise.all(
      entries.map(async (name) => {
        if (!name.endsWith(".wav") && !name.endsWith(".wav.json")) return
        const file = path.join(directory, name)
        try {
          const info = await stat(file)
          if (info.mtimeMs < cutoff) await rm(file, { force: true })
        } catch {}
      }),
    )
  } catch {}
}

function candidates() {
  return [
    process.env.MAKAICODE_TTS_DIR,
    path.join(Global.Path.data, "tts"),
    path.join(os.homedir(), ".local/share/makai/tools/tts"),
    path.resolve(import.meta.dirname, "../../resources/tts"),
  ].filter((value): value is string => Boolean(value))
}

function ttsDirectory() {
  for (const candidate of candidates()) {
    if (existsSync(path.join(candidate, "piper", "piper"))) return candidate
  }
  return candidates()[0]
}

function defaultPiperBinary() {
  return path.join(ttsDirectory(), "piper", "piper")
}

function defaultPiperVoice() {
  return path.join(ttsDirectory(), "pt_BR-faber-medium.onnx")
}

function getPiperBinary() {
  return process.env.MAKAICODE_TTS_PIPER ?? defaultPiperBinary()
}

export const TTS_VOICES = [
  { id: "pt_BR-faber-medium", label: "Voz 1 — Masculina (Faber)" },
  { id: "espeak-f", label: "Voz 2 — Feminina (eSpeak)" },
] as const

export type TtsVoiceId = (typeof TTS_VOICES)[number]["id"]

let selectedVoice: TtsVoiceId | undefined

export function getSelectedVoice(): TtsVoiceId {
  if (selectedVoice) return selectedVoice
  const env = process.env.MAKAICODE_TTS_VOICE
  if (env && TTS_VOICES.some((voice) => voice.id === env)) return env as TtsVoiceId
  return "pt_BR-faber-medium"
}

export function setSelectedVoice(id: TtsVoiceId) {
  selectedVoice = id
}

function getPiperVoice() {
  if (getSelectedVoice() === "espeak-f") return defaultPiperVoice()
  const candidate = path.join(ttsDirectory(), `${getSelectedVoice()}.onnx`)
  if (existsSync(candidate)) return candidate
  return process.env.MAKAICODE_TTS_VOICE ?? defaultPiperVoice()
}

function espeakBinary() {
  const candidate = path.join(ttsDirectory(), "piper", "espeak-ng")
  return existsSync(candidate) ? candidate : undefined
}

export function ensureTts() {
  const installed = existsSync(getPiperBinary()) && existsSync(getPiperVoice())
  return {
    installed,
    message: installed ? "Piper local pronto" : `Piper local não encontrado em ${ttsDirectory()}`,
  }
}

export type PlaybackState = "idle" | "generating" | "playing"

const [playback, setPlayback] = createSignal<{ owner: string; state: PlaybackState } | undefined>(undefined)

let playing: number | undefined
let generating: { pid: number; abort: () => void } | undefined
let stopCurrent: (() => void) | undefined
let generation = 0

async function player(): Promise<((file: string) => string[]) | undefined> {
  const options: Array<[string, string[], (file: string) => string[]]> = process.platform === "win32"
    ? [
        ["ffplay", ["ffplay", "-version"], (file) => ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet", file]],
        ["vlc", ["vlc", "--version"], (file) => ["vlc", "--intf", "dummy", "--play-and-exit", "--quiet", file]],
        ["cvlc", ["cvlc", "--version"], (file) => ["cvlc", "--play-and-exit", "--quiet", file]],
        ["powershell", ["powershell", "-NoProfile", "-Command", "exit 0"], (file) => ["powershell", "-NoProfile", "-Command", `(New-Object Media.SoundPlayer '${file.replace(/'/g, "''")}').PlaySync()`]],
      ]
    : [
        ["paplay", ["paplay", "--version"], (file) => ["paplay", file]],
        ["mpv", ["mpv", "--version"], (file) => ["mpv", "--no-video", "--no-terminal", "--really-quiet", file]],
        ["ffplay", ["ffplay", "-version"], (file) => ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet", file]],
        ["aplay", ["aplay", "--help"], (file) => ["aplay", "-q", file]],
      ]
  for (const [name, probeArgs, build] of options) {
    if (!Bun.which(name)) continue
    const probe = Bun.spawn(probeArgs, { stdout: "ignore", stderr: "ignore" })
    const timer = setTimeout(() => { try { probe.kill() } catch {} }, 1500)
    const code = await probe.exited
    clearTimeout(timer)
    if (code === 0) return build
  }
  return undefined
}

function stopPlaying() {
  if (playing === undefined) return
  try {
    process.kill(playing)
  } catch {}
  playing = undefined
}

function stopGenerating() {
  const current = generating
  if (!current) return
  generating = undefined
  current.abort()
  try {
    process.kill(current.pid)
  } catch {}
}

export function getPlayback() {
  return playback()
}

export function isPlaybackOwner(owner: string) {
  const current = playback()
  return current?.owner === owner ? current.state : undefined
}

export function stopPlayback(owner?: string) {
  const current = playback()
  if (!current) return
  if (owner && current.owner !== owner) return
  const stop = stopCurrent
  stopCurrent = undefined
  generation += 1
  if (stop) stop()
  stopGenerating()
  stopPlaying()
  setPlayback(undefined)
}

export async function speak(text: string, options?: { voice?: string; sessionID?: string; owner?: string }) {
  if (!ensureTts().installed) {
    throw new Error(`Piper local não encontrado em ${ttsDirectory()} — defina MAKAICODE_TTS_DIR`)
  }

  const owner = options?.owner
  const token = ++generation
  if (owner) setPlayback({ owner, state: "generating" })
  stopCurrent = () => {
    if (token !== generation) return
    stopGenerating()
    stopPlaying()
    if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
  }

  const directory = audioDirectory()
  await mkdir(directory, { recursive: true })
  await pruneAudio(directory)
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const file = path.join(directory, `${stamp}.wav`)
  const lib = path.join(ttsDirectory(), "piper")
  const env = {
    ...process.env,
    LD_LIBRARY_PATH: [lib, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":"),
    ESPEAK_DATA_PATH: lib,
  }

  const espeak = espeakBinary()
  const useEspeak = getSelectedVoice() === "espeak-f" && espeak !== undefined
  if (useEspeak) await chmod(espeak!, 0o755).catch(() => {})
  const command = useEspeak
    ? [espeak!, "-v", "pt-br+f3", "-w", file]
    : [getPiperBinary(), "--model", getPiperVoice(), "--output_file", file]
  const child = Bun.spawn(command, { stdin: "pipe", stdout: "ignore", stderr: "pipe", env })
  generating = {
    pid: child.pid,
    abort: () => {
      try {
        child.kill()
      } catch {}
    },
  }
  try {
    child.stdin.write(text.endsWith("\n") ? text : `${text}\n`)
    await child.stdin.end()
  } catch {}
  const error = await new Response(child.stderr).text().catch(() => "")
  const code = await child.exited
  if (generating?.pid === child.pid) generating = undefined
  if (token !== generation) throw new Error("Áudio cancelado")
  if (code !== 0) {
    if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
    stopCurrent = undefined
    throw new Error(`Piper falhou${error.trim() ? `: ${error.trim().split("\n").at(-1)}` : ` (código ${code})`}`)
  }
  const output = Bun.file(file)
  if (!(await output.exists()) || output.size <= 44) {
    if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
    stopCurrent = undefined
    throw new Error("Piper não gerou áudio — verifique se o texto não está vazio")
  }

  await Bun.write(
    `${file}.json`,
    JSON.stringify(
      { text, voice: options?.voice ?? getSelectedVoice(), sessionID: options?.sessionID, createdAt: new Date().toISOString() },
      null,
      2,
    ),
  ).catch(() => {})

  const buildPlayback = await player()
  if (!buildPlayback) {
    if (owner && token === generation) setPlayback(undefined)
    return { file, played: false, done: Promise.resolve(), stop: () => {} }
  }

  stopPlaying()
  stopCurrent = undefined
  const playerProcess = Bun.spawn(buildPlayback(file), { stdio: ["ignore", "ignore", "ignore"] })
  playing = playerProcess.pid
  const stop = () => {
    if (token !== generation) return
    if (playing === playerProcess.pid) stopPlaying()
    stopCurrent = undefined
    if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
  }
  stopCurrent = stop
  if (owner) setPlayback({ owner, state: "playing" })
  const done = playerProcess.exited.then(
    () => {
      if (playing === playerProcess.pid) playing = undefined
      if (token === generation) {
        stopCurrent = undefined
        if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
      }
    },
    () => {
      if (playing === playerProcess.pid) playing = undefined
      if (token === generation) {
        stopCurrent = undefined
        if (owner) setPlayback((current) => (current?.owner === owner ? undefined : current))
      }
    },
  )
  playerProcess.unref()
  return { file, played: true, done, stop }
}
