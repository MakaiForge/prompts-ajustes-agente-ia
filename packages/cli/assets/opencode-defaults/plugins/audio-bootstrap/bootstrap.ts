import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const ALIVE_PEAK = 3
const MIC_CACHE_MS = 12 * 60 * 60 * 1000
const RECORDERS = ["pw-record", "parecord", "arecord"] as const

export function resolveRepo(pluginDir: string) {
  // <repo>/runtime/config/makai_coder/plugins/audio-bootstrap
  return path.resolve(pluginDir, "../../../../..")
}

export function resolveData(_repo?: string) {
  if (process.env.MAKAICODE_DATA_DIR) return process.env.MAKAICODE_DATA_DIR
  // Espelha Global.Path.data: ${XDG_DATA_HOME || ~/.local/share}/makai.
  const home = process.env.MAKAICODE_TEST_HOME ?? process.env.OPENCODE_TEST_HOME ?? os.homedir()
  const base = process.env.XDG_DATA_HOME ?? path.join(home, ".local", "share")
  return path.join(base, "makai")
}

function artifacts(data: string) {
  return [
    path.join(data, "tts", "piper", "piper"),
    path.join(data, "tts", "pt_BR-faber-medium.onnx"),
    path.join(data, "tts", "pt_BR-faber-medium.onnx.json"),
    path.join(data, "stt", "whisper-cli"),
    path.join(data, "stt", "ggml-small.bin"),
  ]
}

export function audioStatus(data: string) {
  const missing = artifacts(data).filter((file) => !existsSync(file))
  return {
    tts: !missing.some((file) => file.includes(`${path.sep}tts${path.sep}`)),
    stt: !missing.some((file) => file.includes(`${path.sep}stt${path.sep}`)),
    missing,
  }
}

function findInstaller(repo: string) {
  const candidates = [
    process.env.MAKAICODE_AUDIO_INSTALLER,
    path.join(repo, "script", "install-audio-tools.sh"),
    path.join(repo, "runtime", "config", "makai_coder", "script", "install-audio-tools.sh"),
  ].filter((value): value is string => Boolean(value))
  return candidates.find((file) => existsSync(file))
}

function log(data: string, message: string) {
  const line = `[${new Date().toISOString()}] ${message}`
  try {
    mkdirSync(path.join(data, "log"), { recursive: true })
    appendFileSync(path.join(data, "log", "audio-bootstrap.log"), line + "\n")
  } catch {}
  console.log("audio-bootstrap: " + message)
}

function pidAlive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export async function runInstaller(repo: string, data: string, logger = (m: string) => log(data, m)) {
  const installer = findInstaller(repo)
  if (!installer) {
    logger("instalador nao encontrado; rode script/install-audio-tools.sh manualmente")
    return false
  }
  const stateDir = path.join(data, "state")
  const lock = path.join(stateDir, "audio-bootstrap.lock")
  try {
    mkdirSync(stateDir, { recursive: true })
    if (existsSync(lock)) {
      const pid = Number(readFileSync(lock, "utf8").trim())
      if (pid > 0 && pidAlive(pid)) {
        logger(`instalacao ja em andamento (pid ${pid})`)
        return false
      }
    }
    writeFileSync(lock, String(process.pid))
  } catch {}

  logger(`instalando ferramentas de audio com ${installer}`)
  const child = Bun.spawn(["bash", installer], {
    env: { ...process.env, MAKAICODE_DATA_DIR: data },
    detached: true,
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  })
  try {
    child.unref()
  } catch {}
  const code = await child.exited
  try {
    if (existsSync(lock) && Number(readFileSync(lock, "utf8").trim()) === process.pid) {
      unlinkSync(lock)
    }
  } catch {}
  logger(`instalador terminou (codigo ${code})`)
  return code === 0
}

async function capture(command: string[]) {
  try {
    const proc = Bun.spawn(command, { stdout: "pipe", stderr: "ignore" })
    const text = await new Response(proc.stdout).text()
    await proc.exited
    return text
  } catch {
    return ""
  }
}

export async function defaultSource() {
  const text = await capture(["pactl", "get-default-source"])
  return text.trim() || undefined
}

export async function listInputSources() {
  const text = await capture(["pactl", "list", "short", "sources"])
  if (!text) return []
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("\t"))
    .filter((cols) => cols.length >= 2 && !cols[1].endsWith(".monitor"))
    .map((cols) => ({ id: cols[0], name: cols[1] }))
}

function recorderCommand(recorder: string, source: string | undefined, file: string) {
  if (recorder === "pw-record")
    return ["pw-record", "--rate", "16000", "--channels", "1", "--format", "s16", ...(source ? ["--target", source] : []), file]
  if (recorder === "parecord")
    return ["parecord", "--rate=16000", "--channels=1", "--format=s16le", ...(source ? [`--device=${source}`] : []), file]
  return ["arecord", "-q", "-f", "S16_LE", "-r", "16000", "-c", "1", ...(source ? ["-D", source] : []), file]
}

function wavPeak(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  let offset = 44
  if (bytes.byteLength >= 12 && String.fromCharCode(...new Uint8Array(bytes, 0, 4)) === "RIFF") {
    let cursor = 12
    while (cursor + 8 <= view.byteLength) {
      const id = String.fromCharCode(...new Uint8Array(bytes, cursor, 4))
      const size = view.getUint32(cursor + 4, true)
      if (id === "data") {
        offset = cursor + 8
        break
      }
      cursor += 8 + size + (size % 2)
    }
  }
  if (bytes.byteLength <= offset) return 0
  const samples = new Int16Array(bytes, offset, Math.floor((bytes.byteLength - offset) / 2))
  let peak = 0
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.abs(samples[index])
    if (value > peak) peak = value
  }
  return peak
}

export async function probePeak(source: string | undefined, ms = 500) {
  const recorder = RECORDERS.find((name) => Bun.which(name))
  if (!recorder) return 0
  const file = path.join(osTmp(), `makai-mic-probe-${Date.now()}.wav`)
  const proc = Bun.spawn(recorderCommand(recorder, source, file), { stdio: ["ignore", "ignore", "ignore"] })
  await Bun.sleep(ms)
  try {
    proc.kill("SIGINT")
  } catch {}
  await proc.exited
  try {
    const bytes = await Bun.file(file).arrayBuffer()
    const peak = wavPeak(bytes)
    return peak
  } catch {
    return 0
  } finally {
    try {
      unlinkSync(file)
    } catch {}
  }
}

function osTmp() {
  return process.env.TMPDIR ?? "/tmp"
}

async function nodeId(source: string) {
  try {
    const dump = JSON.parse(await capture(["pw-dump"])) as Array<{ id?: number; info?: { props?: Record<string, unknown> } }>
    const match = dump.find((item) => item.info?.props?.["node.name"] === source)
    return match?.id !== undefined ? String(match.id) : undefined
  } catch {
    return undefined
  }
}

async function setDefaultSource(source: string) {
  await capture(["pactl", "set-default-source", source])
  if (Bun.which("wpctl")) {
    const id = await nodeId(source)
    if (id) await capture(["wpctl", "set-default", id])
  }
}

function readMicCache(data: string) {
  try {
    const file = path.join(data, "state", "audio-mic.json")
    if (!existsSync(file)) return undefined
    return JSON.parse(readFileSync(file, "utf8")) as { checkedAt: number; default?: string; status: string }
  } catch {
    return undefined
  }
}

function writeMicCache(data: string, value: { default?: string; status: string }) {
  try {
    mkdirSync(path.join(data, "state"), { recursive: true })
    writeFileSync(
      path.join(data, "state", "audio-mic.json"),
      JSON.stringify({ ...value, checkedAt: Date.now() }, null, 2),
    )
  } catch {}
}

export async function healMic(data: string, logger = (m: string) => log(data, m)) {
  if (process.env.MAKAICODE_AUDIO_AUTOMIC === "0") return { changed: false }
  if (!Bun.which("pactl")) return { changed: false }

  const current = await defaultSource()
  if (!current) return { changed: false }

  const cache = readMicCache(data)
  if (cache && cache.default === current && Date.now() - cache.checkedAt < MIC_CACHE_MS) {
    return { changed: false }
  }

  const currentPeak = await probePeak(current)
  if (currentPeak >= ALIVE_PEAK) {
    writeMicCache(data, { default: current, status: "ok" })
    return { changed: false }
  }

  logger(`microfone padrao "${current}" esta mudo (peak ${currentPeak}); procurando fonte viva...`)
  const sources = await listInputSources()
  for (const source of sources) {
    if (source.name === current) continue
    const peak = await probePeak(source.name)
    if (peak >= ALIVE_PEAK) {
      await setDefaultSource(source.name)
      writeMicCache(data, { default: source.name, status: "fixed" })
      logger(`microfone padrao trocado para "${source.name}" (peak ${peak})`)
      return { changed: true, source: source.name }
    }
  }
  writeMicCache(data, { default: current, status: "dead" })
  logger("nenhuma fonte de entrada viva encontrada; mantendo a padrao")
  return { changed: false }
}

let running: Promise<unknown> | undefined

export async function ensureAudio(options: { repo: string; data?: string }) {
  if (running) return running
  const data = options.data ?? resolveData(options.repo)
  running = (async () => {
    const status = audioStatus(data)
    if (status.missing.length === 0) {
      log(data, "ferramentas de audio OK")
      await healMic(data)
      return status
    }
    log(data, `faltando: ${status.missing.join(", ")}`)
    if (process.env.MAKAICODE_AUDIO_AUTOINSTALL === "0") {
      log(data, "auto-instalacao desativada (MAKAICODE_AUDIO_AUTOINSTALL=0)")
      return status
    }
    await runInstaller(options.repo, data)
    const after = audioStatus(data)
    log(data, after.missing.length === 0 ? "ferramentas de audio prontas" : `ainda faltando: ${after.missing.join(", ")}`)
    if (after.missing.length === 0) await healMic(data)
    return after
  })().finally(() => {
    running = undefined
  })
  return running
}
