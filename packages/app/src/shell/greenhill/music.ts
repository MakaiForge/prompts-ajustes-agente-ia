// Green Hill Zone's music, played from the real SMPS source. The text of
// sound/music/Mus81 - GHZ.asm is parsed at runtime into per-label command
// streams, then a scheduler plays them at the driver's 60 Hz tick rate through
// Web Audio: FM channels use their real register voices (2-operator stacks with
// the voice's algorithm, detune and TL), PSG channels are square waves, and the
// drum channel is synthesised.
//
// Timing follows s1.sounddriver.asm exactly: one driver frame is one 60 Hz tick,
// the main tempo is the song header's second tempo byte, and one SMPS unit lasts
// tempo/(tempo-1) frames (TempoWait resets a counter to tempo each time it hits
// zero, so it counts down to 1). A note's duration is length * TempoDivider.
import * as assets from "./data/assets"
import { bytes } from "./bin"

export type MusicHandle = { stop: () => void }

const noteBase = 0x81 // nRst is $80, notes start at $81
const isNote = (value: number) => value >= noteBase && value < noteBase + 8 * 12
const midiFromSmps = (value: number) => {
  const index = value - noteBase
  return (Math.floor(index / 12) + 3) * 12 + (index % 12)
}
const freqFromMidi = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

type Command =
  | { kind: "note"; midi: number; raw: number; length: number }
  | { kind: "rest"; length: number }
  | { kind: "tie"; length: number }
  | { kind: "set"; name: string; args: number[] }
  | { kind: "jump"; target: string }
  | { kind: "call"; target: string }
  | { kind: "return" }
  | { kind: "loop"; index: number; count: number; target: string }
  | { kind: "end" }

const sourceText = new TextDecoder().decode(bytes(assets.musicGhz))
const rawLines = sourceText.split("\n").map((line) => line.replace(/;.*/, "").trimEnd())

const equates = new Map<string, number>()
for (const line of rawLines) {
  const e = line.match(/^([A-Za-z_]\w*):?\s+equ\s+(\$?)([0-9A-Fa-f]+)/)
  if (e) equates.set(e[1]!, parseInt(e[3]!, e[2] === "$" ? 16 : 10))
}
// Voice and sound fields are enums in _smps2asm_inc.asm; the values that matter here.
const namedValues: Record<string, number> = {
  panNone: 0x00, panRight: 0x40, panLeft: 0x80, panCenter: 0xc0, panCentre: 0xc0,
  dKick: 0x81, dSnare: 0x82, dTimpani: 0x83, nMaxPSG: 0xa5,
}

/** Resolves one SMPS item to a byte value, or undefined for non-data items. */
function itemValue(item: string): number | undefined {
  const value = item.trim()
  if (!value) return undefined
  if (value.startsWith("$")) return parseInt(value.slice(1), 16)
  if (value === "nRst") return 0x80
  if (value === "smpsNoAttack") return 0xe7
  if (value === "smpsModOff") return undefined
  if (equates.has(value)) return equates.get(value)
  if (value in namedValues) return namedValues[value]
  if (value.startsWith("fTone_")) return parseInt(value.slice(6), 16)
  const note = value.match(/^n([A-G])(s|b)?(\d)$/)
  if (note) {
    const letter = "CDEFGAB".indexOf(note[1]!)
    const semitone = [0, 2, 4, 5, 7, 9, 11][letter]! + (note[2] === "s" ? 1 : note[2] === "b" ? -1 : 0)
    return noteBase + (Number(note[3]) - 3) * 12 + semitone
  }
  if (/^\d+$/.test(value)) return Number(value)
  return undefined
}

/** Groups the file into label -> ordered source lines (data and commands). */
function parseLabels() {
  const labels = new Map<string, string[]>()
  let current: string[] | null = null
  for (const line of rawLines) {
    const labelMatch = line.match(/^([A-Za-z_]\w*):\s*(.*)$/)
    if (labelMatch) {
      current = []
      labels.set(labelMatch[1]!, current)
      const rest = labelMatch[2]!.trim()
      if (rest) current.push(rest)
      continue
    }
    const trimmed = line.trim()
    if (!trimmed || !current) continue
    current.push(trimmed)
  }
  return labels
}

const labels = parseLabels()

/** Compiles one label's source lines into commands; jump targets stay as names. */
function compileStream(tokens: string[]): Command[] {
  const commands: Command[] = []
  const flat: { data?: string; cmd?: string }[] = []
  for (const token of tokens) {
    if (token.startsWith("dc.b")) {
      for (const part of token.replace("dc.b", "").split(",")) {
        const trimmed = part.trim()
        if (trimmed) flat.push({ data: trimmed })
      }
    } else {
      flat.push({ cmd: token })
    }
  }
  for (let i = 0; i < flat.length; i++) {
    const entry = flat[i]!
    if (entry.cmd) {
      const [name, ...args] = entry.cmd.split(/[\s,]+/).filter(Boolean)
      const values = args.map((a) => itemValue(a)).filter((v): v is number => v !== undefined)
      if (name === "smpsReturn") commands.push({ kind: "return" })
      else if (name === "smpsJump") commands.push({ kind: "jump", target: args[0]! })
      else if (name === "smpsCall") commands.push({ kind: "call", target: args[0]! })
      else if (name === "smpsLoop") commands.push({ kind: "loop", index: values[0] ?? 0, count: (values[1] ?? 0) + 1, target: args[2]! })
      else if (name === "smpsModOff") commands.push({ kind: "set", name, args: [] })
      else if (name) commands.push({ kind: "set", name, args: values })
      continue
    }
    const value = itemValue(entry.data!)
    if (value === undefined) continue
    if (isNote(value)) {
      let length = 1
      const next = flat[i + 1]
      if (next?.data) {
        const lv = itemValue(next.data)
        if (lv !== undefined && lv < 0x80) { length = lv; i++ }
      }
      commands.push({ kind: "note", midi: midiFromSmps(value), raw: value, length })
    } else if (value === 0x80) {
      let length = 1
      const next = flat[i + 1]
      if (next?.data) { const lv = itemValue(next.data); if (lv !== undefined && lv < 0x80) { length = lv; i++ } }
      commands.push({ kind: "rest", length })
    } else if (value === 0xe7) {
      // smpsNoAttack holds the previous note; it takes a duration.
      let length = 1
      const next = flat[i + 1]
      if (next?.data) { const lv = itemValue(next.data); if (lv !== undefined && lv < 0x80) { length = lv; i++ } }
      commands.push({ kind: "tie", length })
    } else if (value < 0x80) {
      const prev = commands[commands.length - 1]
      if (prev && (prev.kind === "rest" || prev.kind === "tie")) prev.length = value
    }
  }
  commands.push({ kind: "end" })
  return commands
}

type Voice = {
  algorithm: number
  feedback: number
  detune: number[]
  coarse: number[]
  rateScale: number[]
  attack: number[]
  decay1: number[]
  decay2: number[]
  sustain: number[]
  release: number[]
  total: number[]
}

/** Parses the smpsVc* lines of a voice bank into one Voice per smpsVcAlgorithm. */
function parseVoices(bankLabel: string): Voice[] {
  const lines = labels.get(bankLabel)
  if (!lines) return []
  const voices: Voice[] = []
  let current: Voice | null = null
  const field = (name: string) => {
    const line = lines.find((l) => l.startsWith(name))
    if (!line) return [] as number[]
    return line
      .replace(name, "")
      .split(",")
      .map((part) => itemValue(part))
      .filter((v): v is number => v !== undefined)
  }
  for (const line of lines) {
    const [name] = line.split(/\s+/)
    if (name === "smpsVcAlgorithm") {
      current = {
        algorithm: field("smpsVcAlgorithm")[0] ?? 0,
        feedback: 0, detune: [], coarse: [], rateScale: [], attack: [],
        decay1: [], decay2: [], sustain: [], release: [], total: [],
      }
      voices.push(current)
    }
    if (!current) continue
    if (name === "smpsVcFeedback") current.feedback = field(name)[0] ?? 0
    else if (name === "smpsVcDetune") current.detune = field(name)
    else if (name === "smpsVcCoarseFreq") current.coarse = field(name)
    else if (name === "smpsVcRateScale") current.rateScale = field(name)
    else if (name === "smpsVcAttackRate") current.attack = field(name)
    else if (name === "smpsVcDecayRate1") current.decay1 = field(name)
    else if (name === "smpsVcDecayRate2") current.decay2 = field(name)
    else if (name === "smpsVcDecayLevel") current.sustain = field(name)
    else if (name === "smpsVcReleaseRate") current.release = field(name)
    else if (name === "smpsVcTotalLevel") current.total = field(name)
  }
  return voices
}

/** Reads the header: tempo, channel labels and their pitch/volume. */
function parseHeader() {
  const tempoLine = rawLines.find((l) => l.includes("smpsHeaderTempo"))
  const tempo = tempoLine ? tempoLine.split(",").map((p) => itemValue(p) ?? 0) : [1, 6]
  const tempoDivider = tempo[0] || 1
  const tempoMod = tempo[tempo.length - 1] || 6

  const voiceLine = rawLines.find((l) => l.includes("smpsHeaderVoice"))
  const voiceBank = voiceLine ? voiceLine.split(/\s+/)[1]! : ""

  const fm: { label: string; pitch: number; volume: number }[] = []
  const psg: { label: string; pitch: number; volume: number; tone: number }[] = []
  let dac: string | null = null
  for (const line of rawLines) {
    if (line.includes("smpsHeaderFM")) {
      const parts = line.replace(/.*smpsHeaderFM\s+/, "").split(",").map((p) => p.trim())
      fm.push({ label: parts[0]!, pitch: itemValue(parts[1]!) ?? 0, volume: itemValue(parts[2]!) ?? 0 })
    } else if (line.includes("smpsHeaderPSG")) {
      const parts = line.replace(/.*smpsHeaderPSG\s+/, "").split(",").map((p) => p.trim())
      psg.push({ label: parts[0]!, pitch: itemValue(parts[1]!) ?? 0, volume: itemValue(parts[2]!) ?? 0, tone: itemValue(parts[4]!) ?? 0 })
    } else if (line.includes("smpsHeaderDAC")) {
      dac = line.replace(/.*smpsHeaderDAC\s+/, "").split(",")[0]!.trim()
    }
  }
  return { tempoDivider, tempoMod, voiceBank, fm, psg, dac }
}

const header = parseHeader()

type Script = { start: string; streams: Map<string, Command[]> }
function buildScript(startLabel: string): Script {
  const streams = new Map<string, Command[]>()
  const prefix = startLabel.replace(/_(FM\d|PSG\d|DAC)$/, "_")
  for (const [label, tokens] of labels) {
    if (label === startLabel || label.startsWith(prefix)) streams.set(label, compileStream(tokens))
  }
  return { start: startLabel, streams }
}

const fmVoices = parseVoices(header.voiceBank)

type Track = {
  script: Script
  label: string
  pc: number
  stack: number[]
  wait: number
  loops: Map<number, number>
  voice: number
  volume: number
  pitch: number
  pan: number
  isPsg: boolean
  isDac: boolean
}

export function playMusic(): MusicHandle | null {
  const AudioCtor = typeof window === "undefined" ? undefined : window.AudioContext ?? (window as any).webkitAudioContext
  if (!AudioCtor) return null
  const context: AudioContext = new AudioCtor()
  void context.resume()

  const master = context.createGain()
  master.gain.value = 0.16
  master.connect(context.destination)

  // TempoWait counts a byte down to 1, so a unit lasts tempo/(tempo-1) frames.
  const framesPerUnit = header.tempoMod / Math.max(1, header.tempoMod - 1)
  const tickSeconds = framesPerUnit / 60

  const tracks: Track[] = []
  const makeTrack = (label: string, isPsg: boolean, isDac: boolean, pitch: number, volume: number) =>
    tracks.push({
      script: buildScript(label), label, pc: 0, stack: [], wait: 0, loops: new Map(),
      voice: 0, volume, pitch, pan: 0x40, isPsg, isDac,
    })
  for (const channel of header.fm) makeTrack(channel.label, false, false, channel.pitch, channel.volume)
  for (const channel of header.psg) makeTrack(channel.label, true, false, channel.pitch, channel.volume)
  if (header.dac) makeTrack(header.dac, false, true, 0, 0)

  const voices = tracks.map((track, index) => {
    const gain = context.createGain()
    gain.gain.value = 0
    const pan = context.createStereoPanner?.()
    if (pan) { pan.pan.value = 0; gain.connect(pan); pan.connect(master) } else gain.connect(master)
    if (track.isDac) return { gain, carrier: null as OscillatorNode | null, modulator: null as OscillatorNode | null, modGain: null as GainNode | null, pan }
    const carrier = context.createOscillator()
    carrier.type = track.isPsg ? "square" : "sine"
    let modulator: OscillatorNode | null = null
    let modGain: GainNode | null = null
    if (!track.isPsg) {
      modulator = context.createOscillator()
      modulator.type = "sine"
      modGain = context.createGain()
      modGain.gain.value = 0
      modulator.connect(modGain)
      modGain.connect(carrier.frequency)
      modulator.start()
    }
    const filter = context.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = track.isPsg ? 7000 : 8000
    carrier.connect(filter)
    filter.connect(gain)
    carrier.start()
    return { gain, carrier, modulator, modGain, pan }
  })

  const noteVoice = (track: Track, midi: number, ticks: number) => {
    const index = tracks.indexOf(track)
    const node = voices[index]!
    const now = context.currentTime
    const duration = Math.max(0.03, ticks * tickSeconds)
    const hz = freqFromMidi(midi)
    if (node.carrier) {
      node.carrier.frequency.setValueAtTime(hz, now)
      if (node.modulator && node.modGain) {
        node.modulator.frequency.setValueAtTime(hz, now)
        const voice = fmVoices[track.voice] ?? fmVoices[0]
        // FM index from the operators' total level (TL attenuates the modulator).
        const modulatorLevel = voice ? (voice.total[1] ?? 0) : 0
        const indexAmount = hz * Math.max(0, 8 - modulatorLevel / 4)
        node.modGain.gain.setValueAtTime(indexAmount, now)
      }
    }
    const peak = track.isPsg ? 0.2 : 0.16
    node.gain.gain.cancelScheduledValues(now)
    node.gain.gain.setValueAtTime(peak, now)
    node.gain.gain.setTargetAtTime(0, now + duration * 0.75, 0.05)
  }

  const drum = (track: Track, sample: number, ticks: number) => {
    if (sample !== 0x81 && sample !== 0x82) return
    const index = tracks.indexOf(track)
    const node = voices[index]!
    const now = context.currentTime
    const length = Math.max(0.05, ticks * tickSeconds)
    const osc = context.createOscillator()
    osc.type = "sine"
    const gain = context.createGain()
    if (sample === 0x81) {
      osc.frequency.setValueAtTime(140, now)
      osc.frequency.exponentialRampToValueAtTime(45, now + length)
      gain.gain.setValueAtTime(0.5, now)
    } else {
      osc.type = "triangle"
      osc.frequency.setValueAtTime(1800, now)
      gain.gain.setValueAtTime(0.25, now)
    }
    gain.gain.setTargetAtTime(0, now, Math.max(0.02, length * 0.3))
    osc.connect(gain)
    gain.connect(master)
    osc.start(now)
    osc.stop(now + length + 0.2)
    void node
  }

  const advance = (track: Track): number => {
    for (let guard = 0; guard < 100000; guard++) {
      const stream = track.script.streams.get(track.label)
      if (!stream) return 1
      const command = stream[track.pc]
      if (!command) { track.label = track.script.start; track.pc = 0; continue }
      switch (command.kind) {
        case "note": {
          const ticks = command.length
          noteVoice(track, command.midi + track.pitch, ticks)
          track.pc++
          return ticks
        }
        case "rest": {
          const ticks = command.length
          track.pc++
          return ticks
        }
        case "tie": {
          const ticks = command.length
          track.pc++
          return ticks
        }
        case "set":
          if (command.name === "smpsSetvoice") track.voice = command.args[0] ?? 0
          else if (command.name === "smpsPan") track.pan = command.args[0] ?? 0x40
          else if (command.name === "smpsAlterVol") track.volume = Math.max(0, Math.min(0x7f, track.volume + (command.args[0] ?? 0)))
          else if (command.name === "smpsAlterPitch") track.pitch += ((command.args[0] ?? 0) << 24) >> 24
          track.pc++
          continue
        case "call":
          track.stack.push(track.pc + 1)
          track.label = command.target
          track.pc = 0
          continue
        case "return":
          track.pc = track.stack.pop() ?? 0
          continue
        case "jump":
          track.label = command.target
          track.pc = 0
          continue
        case "loop": {
          const remaining = track.loops.get(track.pc) ?? command.count
          if (remaining > 1) {
            track.loops.set(track.pc, remaining - 1)
            track.label = command.target
            track.pc = 0
          } else {
            track.loops.delete(track.pc)
            track.pc++
          }
          continue
        }
        case "end":
          track.label = track.script.start
          track.pc = 0
          continue
      }
    }
    return 1
  }

  // The DAC stream is not a note stream: its bytes are samples/durations.
  const dacTrack = tracks.find((track) => track.isDac)
  const advanceDac = (track: Track): number => {
    for (let guard = 0; guard < 1000; guard++) {
      const stream = track.script.streams.get(track.label)
      if (!stream) return 1
      const command = stream[track.pc]
      if (!command) { track.label = track.script.start; track.pc = 0; continue }
      if (command.kind === "note") {
        drum(track, command.raw, command.length)
        track.pc++
        return command.length
      }
      if (command.kind === "rest" || command.kind === "tie") {
        track.pc++
        return command.length
      }
      switch (command.kind) {
        case "jump": track.label = command.target; track.pc = 0; continue
        case "loop": {
          const remaining = track.loops.get(track.pc) ?? command.count
          if (remaining > 1) { track.loops.set(track.pc, remaining - 1); track.label = command.target; track.pc = 0 }
          else { track.loops.delete(track.pc); track.pc++ }
          continue
        }
        case "call": track.stack.push(track.pc + 1); track.label = command.target; track.pc = 0; continue
        case "return": track.pc = track.stack.pop() ?? 0; continue
        default: track.pc++; continue
      }
    }
    return 1
  }

  let stopped = false
  const tick = () => {
    if (stopped) return
    for (const track of tracks) {
      if (track.wait > 0) { track.wait--; continue }
      track.wait = Math.max(0, (track === dacTrack ? advanceDac(track) : advance(track)) - 1)
    }
  }
  const timer = setInterval(tick, Math.max(8, tickSeconds * 1000))

  return {
    stop() {
      stopped = true
      clearInterval(timer)
      for (const voice of voices) {
        voice.gain.gain.value = 0
        try { voice.carrier?.stop() } catch {}
        try { voice.modulator?.stop() } catch {}
      }
      void context.close()
    },
  }
}
