import { For, Show, createEffect, onCleanup, onMount } from "solid-js"
import { createMatrixRain, MATRIX_COLORS, type MatrixColors, type MatrixRain } from "./matrix-rain"
import { createSkyScene, SKY_COLORS, type SkyColors, type SkyKind } from "./sky-scene"

/**
 * Falling glyphs for the themed backdrop.
 *
 * Matrix is a real rain drawn on one canvas: narrow columns packed across the width, each one a
 * trail of glyphs falling straight down with a bright head that cycles through glyphs on its own.
 * Sakura is a handful of petals drifting down at random positions, animated with CSS. Both layers
 * are transparent, so the wallpaper stays fully visible.
 */
export type ParticleKind = "matrix" | "sakura" | SkyKind

const SKY_KINDS = new Set<ParticleKind>(["starfield", "meteor", "clouds"])

export function Particles(props: { kind: ParticleKind; count?: number }) {
  return (
    <div class="makai-particles" aria-hidden="true" data-kind={props.kind}>
      <Show when={props.kind === "matrix"} fallback={<SakuraOrSky kind={props.kind} count={props.count ?? 36} />}>
        <Matrix density={props.count ?? 36} />
      </Show>
    </div>
  )
}

function SakuraOrSky(props: { kind: ParticleKind; count: number }) {
  return (
    <Show when={SKY_KINDS.has(props.kind) ? (props.kind as SkyKind) : undefined} fallback={<Sakura count={props.count} />}>
      {(kind) => <Sky kind={kind()} />}
    </Show>
  )
}

const SAKURA_GLYPHS = ["❀", "✿", "❁", "✾"]
function Sakura(props: { count: number }) {
  const items = () => {
    const total = Math.max(0, Math.floor(props.count))
    if (total === 0) return []
    // Even spread across the width with a little jitter, so more petals fill the gaps.
    const step = 100 / total
    return Array.from({ length: total }, (_, index) => ({
      glyph: SAKURA_GLYPHS[index % SAKURA_GLYPHS.length]!,
      left: Math.min(99, Math.max(0, index * step + (Math.random() - 0.5) * step * 0.6)),
      delay: -(Math.random() * 9),
      duration: 7 + (index % 6) * 1.6,
      size: 1.1 + (index % 4) * 0.22,
    }))
  }

  return (
    <>
      <span class="makai-moon" />
      <span class="makai-stars" />
      <span class="makai-rain" />
      <For each={items()}>
        {(item) => (
          <span
            class="makai-petal"
            style={{
              left: `${item.left}%`,
              "font-size": `${item.size}em`,
              "animation-duration": `${item.duration}s`,
              "animation-delay": `${item.delay}s`,
            }}
          >
            {item.glyph}
          </span>
        )}
      </For>
    </>
  )
}

/**
 * The Matrix rain as one canvas, drawn in a worker when the platform supports OffscreenCanvas so
 * scrolling and the UI never share a frame with it. Falls back to the main thread otherwise.
 * Density changes just rebuild the columns; a resize updates the canvas and column layout.
 */
/** The rain colors from the active theme's CSS variables, so the effect matches the palette. */
function themeMatrixColors(): MatrixColors {
  const style = getComputedStyle(document.documentElement)
  const styles = [style, getComputedStyle(document.body)]
  const read = (name: string, fallback: string) => {
    for (const source of styles) {
      const value = source.getPropertyValue(name).trim()
      if (value) return value
    }
    return fallback
  }
  const trail = read("--makai-accent", read("--v2-icon-icon-accent", MATRIX_COLORS.trail))
  return {
    head: read("--v2-text-text-strong", MATRIX_COLORS.head),
    trail,
    bright: read("--v2-icon-icon-accent-hover", trail),
  }
}

function Matrix(props: { density: number }) {
  let canvas!: HTMLCanvasElement

  onMount(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const colors = themeMatrixColors()

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    const size = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }
    size()

    let worker: Worker | undefined
    let rain: MatrixRain | undefined
    let raf = 0

    if (typeof canvas.transferControlToOffscreen === "function") {
      try {
        const offscreen = canvas.transferControlToOffscreen()
        worker = new Worker(new URL("./matrix-worker.ts", import.meta.url), { type: "module" })
        worker.postMessage({ type: "start", canvas: offscreen, density: props.density, dpr, colors }, [offscreen])
      } catch {
        worker = undefined
      }
    }

    if (!worker) {
      rain = createMatrixRain(canvas, props.density, dpr, colors)
      const loop = (now: number) => {
        rain?.render(now)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    }

    createEffect(() => {
      const density = props.density
      if (worker) worker.postMessage({ type: "density", density })
      else rain = createMatrixRain(canvas, density, dpr, colors)
    })

    // The rain colors are read once at mount from the active theme; a theme switch (or a new accent)
    // rewrites those CSS variables on the same root, so follow them instead of keeping the first palette.
    let applied = colors
    createEffect(() => {
      const next = themeMatrixColors()
      if (next.head === applied.head && next.trail === applied.trail && next.bright === applied.bright) return
      applied = next
      if (worker) worker.postMessage({ type: "colors", colors: next })
      else rain = createMatrixRain(canvas, props.density, dpr, next)
    })

    const onResize = () => {
      size()
      if (worker) worker.postMessage({ type: "resize", width, height })
      else rain?.resize(width, height)
    }
    window.addEventListener("resize", onResize)

    onCleanup(() => {
      cancelAnimationFrame(raf)
      worker?.terminate()
      window.removeEventListener("resize", onResize)
    })
  })

  return <canvas ref={canvas} class="makai-matrix-canvas" aria-hidden="true" />
}

/** The night-sky scenes from sky-scene.ts: stars and a moon, shooting stars, drifting clouds. */
function themeSkyColors(): SkyColors {
  const styles = [getComputedStyle(document.documentElement), getComputedStyle(document.body)]
  const read = (name: string, fallback: string) => {
    for (const source of styles) {
      const value = source.getPropertyValue(name).trim()
      if (value) return value
    }
    return fallback
  }
  const accent = read("--makai-accent", read("--v2-icon-icon-accent", SKY_COLORS.meteor))
  return {
    moon: read("--v2-text-text-strong", SKY_COLORS.moon),
    star: read("--v2-text-text-strong", SKY_COLORS.star),
    cloud: read("--v2-text-text-muted", SKY_COLORS.cloud),
    meteor: accent,
  }
}

function Sky(props: { kind: SkyKind }) {
  let canvas!: HTMLCanvasElement

  onMount(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const scene = createSkyScene(canvas, props.kind, dpr, themeSkyColors())
    scene.resize(window.innerWidth, window.innerHeight)

    let raf = 0
    const loop = (now: number) => {
      scene.render(now)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const onResize = () => scene.resize(window.innerWidth, window.innerHeight)
    window.addEventListener("resize", onResize)

    onCleanup(() => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", onResize)
    })
  })

  return <canvas ref={canvas} class="makai-sky-canvas" aria-hidden="true" />
}
