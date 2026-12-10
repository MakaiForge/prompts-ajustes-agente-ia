/**
 * Plays an animated wallpaper (gif, apng, animated webp) at the window's size, never the photo's.
 *
 * A huge animated image is what freezes the interface: the browser decodes every frame at the
 * photo's full resolution and re-uploads it to the GPU. Here the frames are decoded in a worker,
 * scaled down to the size of the window and drawn on one canvas, with a frame budget. When the
 * machine cannot keep up (CPU-only, a very large animation), it falls back to a still first frame.
 */

export type PlayerHandle = { stop(): void; stats(): PlayerStats }

/** Frame counters, readable from the console while checking whether an animation really plays. */
export type PlayerStats = { frames: number; stills: number; lastFrameMs: number }

/** Frames per second cap: animation reads fine slowly and costs a fraction of a full-rate decode. */
const MAX_FPS = 15

/** Drawing a frame slower than this means the machine cannot animate it: fall back to a still. */
const FRAME_BUDGET_MS = 200

const ANIMATED = /\.(gif|apng|webp)$/i

export function isAnimatedWallpaper(name: string) {
  return ANIMATED.test(name)
}

/**
 * Draws the animated photo behind the interface on a canvas sized to the window. Returns undefined
 * for a still photo (the CSS background keeps it) or when there is no canvas to draw on.
 */
export function playWallpaperAnimation(data: ArrayBuffer, name: string, canvas: HTMLCanvasElement): PlayerHandle | undefined {
  if (!isAnimatedWallpaper(name)) return undefined

  const worker = new Worker(new URL("./wallpaper-player.worker.ts", import.meta.url), { type: "module" })
  const context = canvas.getContext("2d")
  let stopped = false
  const counters: PlayerStats = { frames: 0, stills: 0, lastFrameMs: 0 }

  const resize = () => {
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr))
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr))
    worker.postMessage({ type: "size", width: canvas.width, height: canvas.height })
  }

  worker.onmessage = (event: MessageEvent<{ type: "frame"; bitmap: ImageBitmap } | { type: "still" }>) => {
    if (stopped) {
      if (event.data.type === "frame") event.data.bitmap.close()
      return
    }

    if (event.data.type === "still") {
      // The worker gave up (too slow or unsupported): stop animating, keep what is drawn.
      counters.stills++
      stop()
      return
    }

    if (!context) {
      event.data.bitmap.close()
      return
    }

    // The window is the frame's only consumer: draw it at the size of the canvas, then release it.
    context.drawImage(event.data.bitmap, 0, 0, canvas.width, canvas.height)
    counters.frames++
    counters.lastFrameMs = Math.round(performance.now())
    event.data.bitmap.close()
  }

  const onResize = () => resize()
  window.addEventListener("resize", onResize)
  resize()
  worker.postMessage({ type: "play", data, maxFps: MAX_FPS, budgetMs: FRAME_BUDGET_MS })

  function stop() {
    if (stopped) return
    stopped = true
    window.removeEventListener("resize", onResize)
    worker.terminate()
  }

  return { stop, stats: () => counters }
}
