/// <reference lib="webworker" />

// Decodes an animated wallpaper frame by frame, scaled to the window, and posts one ImageBitmap per
// frame. ImageDecoder (WebCodecs) is used when present; without it only the first frame is drawn.
type Play = { type: "play"; data: ArrayBuffer; maxFps: number; budgetMs: number }
type Size = { type: "size"; width: number; height: number }

let width = 1
let height = 1
let cancelled = false

self.onmessage = (event: MessageEvent<Play | Size>) => {
  const message = event.data

  if (message.type === "size") {
    width = message.width
    height = message.height
    return
  }

  cancelled = false
  void play(message).catch(() => self.postMessage({ type: "still" }))
}

type Decoder = {
  tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } }
  decode(input: { frameIndex: number }): Promise<{ image: VideoFrame }>
  close(): void
}

// Decoding a huge animation at full resolution is what runs the renderer out of memory (and then
// the window reloads, which looks like the app resetting). Above this, only a still is drawn.
const MAX_ANIMATION_BYTES = 160 * 1024 * 1024

type DecoderInit = { data: ArrayBuffer; type: string; desiredWidth?: number; desiredHeight?: number }

async function play(message: Play) {
  const Construct = (self as unknown as { ImageDecoder?: new (init: DecoderInit) => Decoder }).ImageDecoder

  // No WebCodecs (or an old build) or an animation too large to decode safely: a still frame.
  if (!Construct || message.data.byteLength > MAX_ANIMATION_BYTES) {
    await drawStill(message.data)
    self.postMessage({ type: "still" })
    return
  }

  // Decode at the size it is drawn: the frames are never allocated at the photo's full resolution.
  const decoder = new Construct({
    data: message.data,
    type: sniffType(message.data),
    desiredWidth: width,
    desiredHeight: height,
  })
  const interval = 1000 / message.maxFps

  try {
    await decoder.tracks.ready
    const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1
    let index = 0
    // The first frames pay for the decoder's warm-up and the GPU upload; judging them against the
    // budget would stop every animation on the first slow frame. Only later frames are measured.
    let measured = 0
    const GRACE_FRAMES = 5

    // Loop the animation: ImageDecoder yields frames on demand, it never plays by itself.
    while (!cancelled) {
      const started = performance.now()
      const { image } = await decoder.decode({ frameIndex: index })
      index = (index + 1) % frameCount

      try {
        // The decoder already produced the frame at the window's size (desiredWidth/Height), so the
        // bitmap is made as-is: a redundant resize here is pure cost on a software GPU.
        const bitmap = await createImageBitmap(image)
        if (cancelled) {
          bitmap.close()
          break
        }
        self.postMessage({ type: "frame", bitmap }, [bitmap])
      } finally {
        image.close()
      }

      // Too slow for this machine: stop animation and keep the last frame as a still.
      measured++
      if (measured > GRACE_FRAMES && performance.now() - started > message.budgetMs) {
        self.postMessage({ type: "still" })
        return
      }

      const delay = Math.max(0, interval - (performance.now() - started))
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
    }
  } finally {
    decoder.close()
  }
}

// The first frame only, reduced to the window; used without WebCodecs.
async function drawStill(data: ArrayBuffer) {
  const bitmap = await createImageBitmap(new Blob([data]), { resizeWidth: width, resizeHeight: height, resizeQuality: "medium" })

  try {
    self.postMessage({ type: "frame", bitmap }, [bitmap])
  } catch {
    bitmap.close()
  }
}

// The decoder needs the media type; the magic bytes identify it without the file name.
function sniffType(data: ArrayBuffer) {
  const bytes = new Uint8Array(data, 0, Math.min(12, data.byteLength))
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif"
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png"
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    const isWebp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    return isWebp ? "image/webp" : "image/png"
  }

  return "image/gif"
}

export {}
