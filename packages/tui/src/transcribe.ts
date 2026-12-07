import { mkdtemp, rm } from "node:fs/promises"
import { cpus, tmpdir } from "node:os"
import path from "node:path"
import { createSignal } from "solid-js"
import os from "node:os"
import { Global } from "@opencode/util/global"

import { existsSync } from "node:fs"

function resolveSttDirectory() {
  const candidates = [
    process.env.MAKAICODE_STT_DIR,
    path.join(Global.Path.data, "stt"),
    path.join(os.homedir(), ".local/share/makai/tools/stt"),
    path.resolve(import.meta.dirname, "../../resources/stt"),
  ].filter((value): value is string => Boolean(value))
  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, "whisper-cli"))) return candidate
  }
  return candidates[0]
}

const sttDirectory = resolveSttDirectory()
const whisperBinary = process.env.MAKAICODE_WHISPER_BIN ?? path.join(sttDirectory, "whisper-cli")
const whisperModel = process.env.MAKAICODE_WHISPER_MODEL ?? path.join(sttDirectory, "ggml-small.bin")
const whisperLanguage = process.env.MAKAICODE_WHISPER_LANG ?? "pt"

export type Recording = {
  file: string
  stop(): Promise<string>
  cancel(): Promise<void>
}

/** Limite duro de duração da transcrição (ms). Evita_ui presa em "transcribing". */
const TRANSCRIBE_TIMEOUT_MS = Number(process.env.MAKAICODE_STT_TIMEOUT_MS ?? 120_000)
const WHISPER_THREADS = Math.min(4, Math.max(1, cpus().length))
const activeTranscriptions = new Map<string, number>()

/** Cancela a transcrição em andamento de uma sessão (mata o processo whisper). */
export function cancelTranscription(sessionID: string) {
  const pid = activeTranscriptions.get(sessionID)
  if (pid === undefined) return
  activeTranscriptions.delete(sessionID)
  try { process.kill(pid, "SIGTERM") } catch {}
}


export type RecordingState = "idle" | "recording" | "transcribing"

type SessionRecording = {
  state: RecordingState
  recording?: Recording
}

const recordings = new Map<string, SessionRecording>()
const [version, setVersion] = createSignal(0)

function notify() {
  setVersion((v) => v + 1)
}

export function getRecording(sessionID: string): SessionRecording {
  version() // reactive
  return recordings.get(sessionID) ?? { state: "idle" }
}

export function getActiveRecordingSession(): string | undefined {
  version() // reactive
  for (const [sessionID, state] of recordings.entries()) {
    if (state.state === "recording" || state.state === "transcribing") return sessionID
  }
}

export function setRecordingState(sessionID: string, next: SessionRecording) {
  if (next.state === "idle" && !next.recording) recordings.delete(sessionID)
  else recordings.set(sessionID, next)
  notify()
}

export async function cancelRecording(sessionID: string) {
  const current = recordings.get(sessionID)
  if (!current?.recording) {
    recordings.delete(sessionID)
    notify()
    return
  }
  recordings.delete(sessionID)
  notify()
  await current.recording.cancel().catch(() => {})
}

const pendingTranscripts = new Map<string, string>()

/** Texto transcrito aguardando o prompt da sessão consumir. */
export function getPendingTranscript(sessionID: string): string | undefined {
  version()
  return pendingTranscripts.get(sessionID)
}

export function clearPendingTranscript(sessionID: string) {
  if (!pendingTranscripts.delete(sessionID)) return
  notify()
}

export function setPendingTranscript(sessionID: string, text: string) {
  pendingTranscripts.set(sessionID, text)
  notify()
}

/**
 * Finaliza a gravação de uma sessão de qualquer tela/aba: para o gravador,
 * transcreve e deixa o texto pendente para o prompt correspondente.
 */
export async function finishRecording(
  sessionID: string,
  options?: { onStatus?: (message: string) => void },
): Promise<string | undefined> {
  const current = recordings.get(sessionID)
  if (!current?.recording || current.state !== "recording") return undefined
  setRecordingState(sessionID, { state: "transcribing", recording: current.recording })
  try {
    const file = await current.recording.stop()
    const text = await transcribe(file, { sessionID, onStatus: options?.onStatus })
    await current.recording.cancel().catch(() => {})
    if (text) setPendingTranscript(sessionID, text)
    return text
  } catch (error) {
    await current.recording.cancel().catch(() => {})
    throw error
  } finally {
    setRecordingState(sessionID, { state: "idle" })
  }
}

function recorderCandidates(file: string) {
  const source = process.env.MAKAICODE_AUDIO_SOURCE
  const candidates: string[][] = []
  if (Bun.which("pw-record"))
    candidates.push([
      "pw-record",
      "--rate",
      "16000",
      "--channels",
      "1",
      "--format",
      "s16",
      ...(source ? ["--target", source] : []),
      file,
    ])
  if (Bun.which("parecord"))
    candidates.push([
      "parecord",
      "--rate=16000",
      "--channels=1",
      "--format=s16le",
      ...(source ? [`--device=${source}`] : []),
      file,
    ])
  if (Bun.which("arecord"))
    candidates.push([
      "arecord",
      "-q",
      "-f",
      "S16_LE",
      "-r",
      "16000",
      "-c",
      "1",
      ...(source ? ["-D", source] : []),
      file,
    ])
  return candidates
}

export async function startRecording(): Promise<Recording> {
  const directory = await mkdtemp(path.join(tmpdir(), "makaicode-stt-"))
  const file = path.join(directory, "audio.wav")
  const candidates = recorderCandidates(file)
  if (!candidates.length) {
    await rm(directory, { recursive: true, force: true })
    throw new Error("Nenhum gravador encontrado — instale pipewire-utils, pulseaudio-utils ou alsa-utils")
  }

  let process: Bun.Subprocess<"ignore", "ignore", "pipe"> | undefined
  const failures: string[] = []
  for (const command of candidates) {
    const candidate = Bun.spawn(command, { stdio: ["ignore", "ignore", "pipe"] })
    await Bun.sleep(250)
    if (candidate.exitCode === null) {
      process = candidate
      break
    }
    const error = (await new Response(candidate.stderr).text()).trim()
    failures.push(`${command[0]}${error ? `: ${error.split("\n").at(-1)}` : ` (código ${candidate.exitCode})`}`)
  }
  if (!process) {
    await rm(directory, { recursive: true, force: true })
    throw new Error(`Não foi possível iniciar a gravação — ${failures.join("; ")}`)
  }
  const recorderProcess = process

  const finish = async (signal: "SIGINT" | "SIGTERM") => {
    if (recorderProcess.exitCode === null) {
      recorderProcess.kill(signal)
      await recorderProcess.exited
    }
  }

  const captured = async () => {
    const bytes = await Bun.file(file)
      .arrayBuffer()
      .catch(() => new ArrayBuffer(0))
    let offset = 44
    const view = new DataView(bytes)
    if (view.byteLength >= 12 && String.fromCharCode(...new Uint8Array(bytes, 0, 4)) === "RIFF") {
      let cursor = 12
      while (cursor + 8 <= view.byteLength) {
        const id = String.fromCharCode(...new Uint8Array(bytes, cursor, 4))
        const size = view.getUint32(cursor + 4, true)
        if (id === "data") { offset = cursor + 8; break }
        cursor += 8 + size + (size % 2)
      }
    }
    if (bytes.byteLength <= offset) throw new Error("Nenhum áudio foi capturado — verifique o microfone e o dispositivo de entrada")
    let peak = 0
    const samples = new Int16Array(bytes, offset, Math.floor((bytes.byteLength - offset) / 2))
    for (let index = 0; index < samples.length; index += 1) {
      const value = Math.abs(samples[index])
      if (value > peak) peak = value
    }
    if (peak < 32) throw new Error("Nenhum som chegou ao microfone — verifique o dispositivo de entrada e o volume")
  }

  return {
    file,
    async stop() {
      await finish("SIGINT")
      await captured()
      return file
    },
    async cancel() {
      await finish("SIGTERM")
      await rm(directory, { recursive: true, force: true })
    },
  }
}

export async function transcribe(file: string, options?: { onStatus?: (message: string) => void; sessionID?: string }) {
  if (!(await Bun.file(whisperBinary).exists())) {
    throw new Error(`Whisper local não encontrado em ${whisperBinary}`)
  }
  if (!(await Bun.file(whisperModel).exists())) {
    options?.onStatus?.("Modelo do Whisper ausente…")
    throw new Error(
      `Modelo do Whisper não encontrado em ${whisperModel} — o build precisa incluir o bundle STT offline`,
    )
  }
  if (!(await Bun.file(file).exists())) {
    throw new Error(`Arquivo de áudio não encontrado: ${file}`)
  }

  const prefix = file.replace(/\.wav$/i, "")
  const process = Bun.spawn(
    [
      whisperBinary,
      "--model",
      whisperModel,
      "--file",
      file,
      "--language",
      whisperLanguage,
      "--output-txt",
      "--output-file",
      prefix,
      "--no-timestamps",
      "--no-prints",
      "--threads",
      String(WHISPER_THREADS),
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  )
  const session = options?.sessionID
  if (session) activeTranscriptions.set(session, process.pid)
  let timeout: ReturnType<typeof setTimeout> | undefined
  const timer = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      try { process.kill("SIGTERM") } catch {}
      reject(new Error(`Transcrição excedeu ${Math.round(TRANSCRIBE_TIMEOUT_MS / 1000)}s — áudio muito longo`))
    }, TRANSCRIBE_TIMEOUT_MS)
  })
  let stdout = ""
  let stderr = ""
  let code: number
  try {
    ;[stdout, stderr, code] = await Promise.race([
      Promise.all([
        new Response(process.stdout).text(),
        new Response(process.stderr).text(),
        process.exited,
      ]) as Promise<[string, string, number]>,
      timer,
    ])
  } finally {
    if (timeout) clearTimeout(timeout)
    if (session) activeTranscriptions.delete(session)
  }
  if (code !== 0) {
    const detail = [stderr, stdout]
      .join("\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .at(-1)
    throw new Error(`Whisper falhou${detail ? `: ${detail}` : ` (código ${code})`}`)
  }

  const txt = Bun.file(`${prefix}.txt`)
  if (!(await txt.exists())) {
    throw new Error("Whisper não gerou o arquivo de transcrição")
  }
  const output = await txt.text()
  return output
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}
