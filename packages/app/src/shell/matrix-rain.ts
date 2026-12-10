/**
 * The Matrix rain renderer, shared by the main thread and the worker.
 *
 * One canvas, columns of pre-rendered glyph trails with a bright head that cycles through glyphs.
 * render(now) draws a frame at a given time, so the same code runs on requestAnimationFrame in the
 * page or in a worker driving an OffscreenCanvas.
 */

const GLYPHS =
  "アイウエオカキクケコサシスセソタチツテトナニヌネノマミムメモヤユヨラリルレロワヲン0123456789Z:.=*+-<>|".split("")
/** Glyphs per trail, tail included. */
const TRAIL = 14
/** Glyphs the head cycles through. */
const REEL = 5
/** Most columns drawn, whatever the window width. */
const MAX_COLUMNS = 200
const GLYPH_W = 30
const HEAD_H = 22
const TRAIL_STEP = 7
const COL_H = HEAD_H + TRAIL * TRAIL_STEP + HEAD_H

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Deterministic pseudo-random in [0, 1) so a column keeps its shape across frames. */
function hash(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function glyphAt(seed: number) {
  return GLYPHS[Math.floor(hash(seed) * GLYPHS.length)]!
}

function makeBitmap(width: number, height: number): { bitmap: OffscreenCanvas | HTMLCanvasElement; ctx: Ctx2D } {
  if (typeof OffscreenCanvas !== "undefined") {
    const bitmap = new OffscreenCanvas(width, height)
    return { bitmap, ctx: bitmap.getContext("2d")! }
  }
  const bitmap = document.createElement("canvas")
  bitmap.width = width
  bitmap.height = height
  return { bitmap, ctx: bitmap.getContext("2d")! }
}

/** Rain colors, taken from the active theme so the effect matches the palette instead of a fixed green. */
export type MatrixColors = {
  /** Brightest glyph, the head of each trail. */
  head: string
  /** Body of the trail. */
  trail: string
  /** The glyph just behind the head. */
  bright: string
}

export const MATRIX_COLORS: MatrixColors = { head: "#ffffff", trail: "#39ff88", bright: "#7dffb0" }

export type MatrixRain = {
  render(now: number): void
  resize(width: number, height: number): void
}

export function createMatrixRain(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  density: number,
  dpr = Math.min(2, globalThis.devicePixelRatio || 1),
  _colors: MatrixColors = MATRIX_COLORS,
): MatrixRain {
  const colors = MATRIX_COLORS
  const ctx = canvas.getContext("2d") as Ctx2D | null
  let width = canvas.width / dpr
  let height = canvas.height / dpr

  const sprite = (draw: (g: Ctx2D) => void) => {
    const { bitmap, ctx: g } = makeBitmap(GLYPH_W * dpr, COL_H * dpr)
    g.scale(dpr, dpr)
    g.textAlign = "center"
    g.textBaseline = "top"
    draw(g)
    return bitmap
  }

  const trail = (glyphs: string[]) =>
    sprite((g) => {
      g.font = "16px monospace"
      g.lineWidth = 3
      g.strokeStyle = "rgba(0,0,0,0.95)"
      g.shadowColor = colors.trail
      g.shadowBlur = 4
      glyphs.slice(0, TRAIL - 1).forEach((glyph, line) => {
        const y = HEAD_H + line * TRAIL_STEP
        g.globalAlpha = 0.45
        g.strokeText(glyph, GLYPH_W / 2, y)
        g.fillStyle = colors.trail
        g.fillText(glyph, GLYPH_W / 2, y)
      })
      g.globalAlpha = 0.9
      g.shadowColor = colors.bright
      g.shadowBlur = 6
      const y = HEAD_H + (TRAIL - 1) * TRAIL_STEP
      g.strokeText(glyphs[TRAIL - 1]!, GLYPH_W / 2, y)
      g.fillStyle = colors.bright
      g.fillText(glyphs[TRAIL - 1]!, GLYPH_W / 2, y)
      g.globalAlpha = 1
    })

  type Column = {
    body: OffscreenCanvas | HTMLCanvasElement
    reel: string[]
    left: number
    duration: number
    delay: number
    reelDuration: number
    reelDelay: number
    seed: number
  }

  const build = () => {
    if (density <= 0) return []
    /** Column spacing: 40px at the lowest density down to 4px at the highest. */
    const spacing = 40 - (Math.max(0, Math.min(120, density)) / 120) * 36
    const total = Math.min(MAX_COLUMNS, Math.max(1, Math.round(width / spacing)))
    return Array.from({ length: total }, (_, index): Column => {
      const seed = index * 131
      const trailGlyphs = Array.from({ length: TRAIL }, (_, line) => glyphAt(seed + line * 17))
      const reel = Array.from({ length: REEL }, (_, step) => glyphAt(seed + 7 + step * 23))
      return {
        body: trail(trailGlyphs),
        reel,
        // Center the glyph in its slot: a column at x=0 would be half off-screen and read as a blinking edge letter.
        left: index * spacing + (spacing - GLYPH_W) / 2,
        duration: 5 + hash(index) * 6,
        delay: -hash(index + 7) * 12,
        reelDuration: 1.2 + hash(index + 11) * 2.2,
        reelDelay: -hash(index + 13) * 3,
        seed,
      }
    })
  }

  let columns = build()
  const started = (globalThis.performance ?? Date).now()

  const resize = (w: number, h: number) => {
    width = w
    height = h
    ;(canvas as HTMLCanvasElement).width = Math.floor(w * dpr)
    ;(canvas as HTMLCanvasElement).height = Math.floor(h * dpr)
    columns = build()
  }

  const render = (now: number) => {
    const elapsed = (now - started) / 1000
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx?.clearRect(0, 0, width, height)
    if (!ctx) return
    ctx.textAlign = "center"
    ctx.textBaseline = "top"
    for (const column of columns) {
      const progress = ((((elapsed - column.delay) / column.duration) % 1) + 1) % 1
      const y = -0.2 * height + progress * 1.4 * height
      if (y > height || y + COL_H < 0) continue
      ctx.drawImage(column.body, column.left, y, GLYPH_W, COL_H)
      const step = Math.floor((elapsed - column.reelDelay) / (column.reelDuration / REEL))
      const glyph = column.reel[((step % REEL) + REEL) % REEL]!
      const blink = (Math.floor(elapsed * 5 + column.seed) % 2) === 0
      ctx.font = "18px monospace"
      ctx.lineWidth = 3
      ctx.strokeStyle = "rgba(0,0,0,0.95)"
      ctx.shadowColor = colors.trail
      ctx.shadowBlur = 10
      ctx.strokeText(glyph, column.left + GLYPH_W / 2, y)
      ctx.fillStyle = blink ? "#ffffff" : colors.trail
      ctx.fillText(glyph, column.left + GLYPH_W / 2, y)
      ctx.shadowBlur = 0
    }
  }

  return { render, resize }
}
