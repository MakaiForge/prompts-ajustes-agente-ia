import chargeUrl from "../../../../../assets/megaman/sounds/charge.wav"
import chargeMaxUrl from "../../../../../assets/megaman/sounds/charge-max.wav"
import shootUrl from "../../../../../assets/megaman/sounds/shoot.wav"
import shootChargedUrl from "../../../../../assets/megaman/sounds/shoot-charged.wav"
import jumpUrl from "../../../../../assets/megaman/sounds/jump.wav"
import landUrl from "../../../../../assets/megaman/sounds/land.wav"
import dashUrl from "../../../../../assets/megaman/sounds/dash.wav"
import wallGrabUrl from "../../../../../assets/megaman/sounds/wall-grab.wav"
import enemyHitUrl from "../../../../../assets/megaman/sounds/enemy-hit.wav"

/**
 * Real Mega Man X sound effects (from the project's assets/megaman/sounds/ folder), played through
 * Web Audio so overlapping shots and a looping charge work without juggling <audio> elements.
 */
const SOURCES = {
  charge: chargeUrl,
  chargeMax: chargeMaxUrl,
  shoot: shootUrl,
  shootCharged: shootChargedUrl,
  jump: jumpUrl,
  land: landUrl,
  dash: dashUrl,
  wallGrab: wallGrabUrl,
  enemyHit: enemyHitUrl,
}

type SoundId = keyof typeof SOURCES

let audioContext: AudioContext | undefined
const buffers = new Map<SoundId, AudioBuffer>()
const loading = new Map<SoundId, Promise<AudioBuffer | undefined>>()

function context() {
  if (!audioContext) audioContext = new AudioContext()
  if (audioContext.state === "suspended") void audioContext.resume()
  return audioContext
}

function load(id: SoundId): Promise<AudioBuffer | undefined> {
  const cached = buffers.get(id)
  if (cached) return Promise.resolve(cached)
  const pending = loading.get(id)
  if (pending) return pending
  const request = fetch(SOURCES[id])
    .then((response) => response.arrayBuffer())
    .then((data) => context().decodeAudioData(data))
    .then((buffer) => {
      buffers.set(id, buffer)
      return buffer
    })
    .catch(() => undefined)
  loading.set(id, request)
  return request
}

/** Warms the cache so the first shot is not late; failures stay silent. */
export function preloadSounds() {
  for (const id of Object.keys(SOURCES) as SoundId[]) void load(id)
}

export function playSound(id: SoundId, volume = 0.5) {
  void load(id).then((buffer) => {
    if (!buffer) return
    const ctx = context()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.buffer = buffer
    source.connect(gain)
    gain.connect(ctx.destination)
    source.start()
  })
}

/**
 * Starts the charge whine on a loop. Returns a handle that can jump to the max-charge loop or stop.
 */
export function startCharge() {
  const ctx = context()
  const gain = ctx.createGain()
  gain.gain.value = 0.35
  gain.connect(ctx.destination)
  let source: AudioBufferSourceNode | undefined
  let stopped = false

  const play = (id: SoundId) => {
    void load(id).then((buffer) => {
      if (!buffer || stopped) return
      source?.stop()
      const next = ctx.createBufferSource()
      next.buffer = buffer
      next.loop = true
      next.connect(gain)
      next.start()
      source = next
    })
  }

  play("charge")

  return {
    max() {
      if (stopped) return
      play("chargeMax")
    },
    stop() {
      stopped = true
      try {
        source?.stop()
      } catch {}
      source = undefined
      gain.disconnect()
    },
  }
}

export type ChargeHandle = ReturnType<typeof startCharge>
