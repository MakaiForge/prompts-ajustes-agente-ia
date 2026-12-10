import { onCleanup, onMount } from "solid-js"
import { createWorld, step } from "./world"
import { createFramebuffer, render } from "./render"
import { playMusic, type MusicHandle } from "./music"
import type { Input } from "./player"

const STEP_MS = 1000 / 60
const SCALE = 2

/**
 * The Green Hill Zone overlay: a transparent, fixed canvas over the whole window
 * running the ported Sonic 1 simulation, with the real GHZ1 level and Sonic's
 * real sprites. It never opens another window and never takes pointer input, so
 * the app underneath keeps working; ESC closes it and restores focus.
 */
export function SonicOverlay(props: { onExit: () => void }) {
  let canvas!: HTMLCanvasElement
  let ctx!: CanvasRenderingContext2D
  let image!: ImageData
  let offscreen: HTMLCanvasElement | null = null
  let offscreenCtx: CanvasRenderingContext2D | null = null

  onMount(() => {
    ctx = canvas.getContext("2d")!
    let width = 0
    let height = 0
    const world = createWorld()
    const fb = createFramebuffer(1, 1)

    const resize = () => {
      width = Math.max(1, Math.floor(window.innerWidth / SCALE))
      height = Math.max(1, Math.floor(window.innerHeight / SCALE))
      canvas.width = width * SCALE
      canvas.height = height * SCALE
      const next = createFramebuffer(width, height)
      fb.width = next.width
      fb.height = next.height
      fb.rgba = next.rgba
      image = ctx.createImageData(width, height)
      offscreen ??= document.createElement("canvas")
      offscreen.width = width
      offscreen.height = height
      offscreenCtx = offscreen.getContext("2d")
    }
    resize()

    const input: Input = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false }
    let jumpQueued = false

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        props.onExit()
        return
      }
      // Leave Ctrl/Alt/Meta combos (such as the toggle itself) to the app keymap.
      if (event.ctrlKey || event.altKey || event.metaKey) return
      // The overlay is a game mode: movement keys are captured even while the
      // chat input has focus (it keeps focus since the overlay takes none).
      switch (event.key.toLowerCase()) {
        case "a":
        case "arrowleft":
          input.left = true
          break
        case "d":
        case "arrowright":
          input.right = true
          break
        case "w":
        case "arrowup":
          input.up = true
          break
        case "s":
        case "arrowdown":
          input.down = true
          break
        case " ":
        case "z":
        case "x":
          if (!input.jumpHeld && !event.repeat) jumpQueued = true
          input.jumpHeld = true
          break
        default:
          return
      }
      event.preventDefault()
    }

    const onKeyUp = (event: KeyboardEvent) => {
      switch (event.key.toLowerCase()) {
        case "a":
        case "arrowleft":
          input.left = false
          break
        case "d":
        case "arrowright":
          input.right = false
          break
        case "w":
        case "arrowup":
          input.up = false
          break
        case "s":
        case "arrowdown":
          input.down = false
          break
        case " ":
        case "z":
        case "x":
          input.jumpHeld = false
          break
      }
    }

    let raf = 0
    let last = performance.now()
    let accumulator = 0

    const draw = () => {
      render(world, fb)
      image.data.set(fb.rgba)
      if (!offscreen || !offscreenCtx) {
        ctx.putImageData(image, 0, 0)
        return
      }
      // putImageData ignores transforms, so blit the 1x buffer scaled.
      offscreenCtx.putImageData(image, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height)
    }

    const loop = (now: number) => {
      const elapsed = Math.min(250, now - last)
      last = now
      accumulator += elapsed
      while (accumulator >= STEP_MS) {
        input.jumpPressed = jumpQueued
        jumpQueued = false
        step(world, input)
        input.jumpPressed = false
        accumulator -= STEP_MS
      }
      draw()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("keyup", onKeyUp, true)
    window.addEventListener("resize", resize)

    let music: MusicHandle | null = null
    try {
      music = playMusic()
    } catch {
      // Audio is optional: the overlay still runs without it.
    }

    onCleanup(() => {
      music?.stop()
      cancelAnimationFrame(raf)
      window.removeEventListener("keydown", onKeyDown, true)
      window.removeEventListener("keyup", onKeyUp, true)
      window.removeEventListener("resize", resize)
    })
  })

  return (
    <div class="makai-sonic" style={{ position: "fixed", inset: "0", "z-index": "2147483000", "pointer-events": "none" }}>
      <canvas
        ref={canvas}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          "pointer-events": "none",
          "image-rendering": "pixelated",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "12px",
          bottom: "12px",
          padding: "6px 10px",
          "border-radius": "6px",
          background: "rgba(10, 21, 38, 0.75)",
          color: "#a9e4ff",
          "font-family": "monospace",
          "font-size": "12px",
          "line-height": "1.5",
        }}
      >
        <div>💫 Green Hill Zone — A/D andar · W olhar para cima · S agachar/rolar · espaço/Z pular · ESC sair</div>
      </div>
    </div>
  )
}
