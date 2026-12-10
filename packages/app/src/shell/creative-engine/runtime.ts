import type { CreativeManifest, CreativeLayer } from "./manifest"
import { normalizeManifest } from "./manifest"
import { renderWebGL } from "./webgl"
import { renderWebGPU } from "./webgpu"
import { renderSVG } from "./svg"

export type CreativeHandle = {
  dispose: () => void
  pause: () => void
  resume: () => void
}

function reduced() {
  if (typeof window === "undefined") return false
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false
}

function applyBase(el: HTMLElement, layer: CreativeLayer) {
  el.style.position = "absolute"
  el.style.inset = "0"
  el.style.opacity = String(layer.opacity ?? 1)
  el.style.mixBlendMode = (layer.blend ?? "normal") as string
  el.style.transform = `translate(${layer.x ?? 0}px, ${layer.y ?? 0}px) scale(${layer.scale ?? 1}) rotate(${layer.rotate ?? 0}deg)`
  el.style.pointerEvents = layer.interactive ? "auto" : "none"
  el.style.display = layer.visible === false ? "none" : "block"
}

function renderCss(root: HTMLElement, layer: CreativeLayer) {
  const el = document.createElement("div")
  applyBase(el, layer)
  const p = (layer.params ?? {}) as Record<string, string>
  if (typeof p.background === "string") el.style.background = p.background
  if (typeof p.filter === "string") el.style.filter = p.filter
  if (typeof p.backdropFilter === "string") el.style.backdropFilter = p.backdropFilter
  if (typeof p.animation === "string") el.style.animation = p.animation
  if (typeof p.backgroundSize === "string") el.style.backgroundSize = p.backgroundSize
  root.appendChild(el)
  return () => el.remove()
}

function renderImage(root: HTMLElement, layer: CreativeLayer) {
  const el = document.createElement("img")
  applyBase(el, layer)
  el.style.width = "100%"
  el.style.height = "100%"
  el.style.objectFit = (layer.params?.fit as string) ?? "cover"
  if (layer.src) el.src = layer.src
  el.decoding = "async"
  root.appendChild(el)
  return () => el.remove()
}

function renderVideo(root: HTMLElement, layer: CreativeLayer, signal: { paused: boolean }) {
  const el = document.createElement("video")
  applyBase(el, layer)
  el.style.width = "100%"; el.style.height = "100%"; el.style.objectFit = (layer.params?.fit as string) ?? "cover"
  el.muted = true; el.loop = true; el.autoplay = !signal.paused; el.playsInline = true
  if (layer.src) el.src = layer.src
  if (!signal.paused) void el.play().catch(() => {})
  root.appendChild(el)
  return () => { el.pause(); el.remove() }
}

function renderCanvas2D(root: HTMLElement, layer: CreativeLayer, signal: { paused: boolean }) {
  const canvas = document.createElement("canvas")
  applyBase(canvas, layer)
  canvas.style.width = "100%"
  canvas.style.height = "100%"
  root.appendChild(canvas)
  const ctx = canvas.getContext("2d")
  const count = Math.max(0, Math.min(8000, Number(layer.params?.count ?? 120)))
  const color = String(layer.params?.color ?? "rgba(120,255,180,0.7)")
  const dots = Array.from({ length: count }, (_, i) => ({ x: (i * 97) % 1000, y: (i * 53) % 1000, r: 1 + (i % 3), v: 0.2 + (i % 5) * 0.1, a: 0.3 + ((i % 7) / 10) }))
  let raf = 0
  let last = 0
  const target = Math.max(10, Math.min(60, Number(layer.params?.fps ?? 30)))
  const interval = 1000 / target
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const r = canvas.getBoundingClientRect()
    const w = Math.max(1, Math.floor(r.width * dpr))
    const h = Math.max(1, Math.floor(r.height * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw)
    if (signal.paused || !ctx) return
    if (now - last < interval) return
    last = now
    resize()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const d of dots) {
      d.y += d.v * (layer.speed ?? 1)
      if (d.y > 1000) d.y = -10
      ctx.globalAlpha = d.a
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc((d.x / 1000) * canvas.width, (d.y / 1000) * canvas.height, d.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  raf = requestAnimationFrame(draw)
  return () => { cancelAnimationFrame(raf); canvas.remove() }
}

export function mountCreativeEngine(root: HTMLElement, manifest: CreativeManifest): CreativeHandle {
  const m = normalizeManifest(manifest)
  const signal = { paused: reduced() && m.reducedMotion?.fallback === "pause" }
  const disposers: Array<() => void> = []
  root.style.position = root.style.position || "relative"
  root.style.overflow = root.style.overflow || "hidden"

  for (const layer of m.layers) {
    if (layer.visible === false) continue
    if (layer.type === "css") { disposers.push(renderCss(root, layer)); continue }
    if (layer.type === "image") { disposers.push(renderImage(root, layer)); continue }
    if (layer.type === "video") { disposers.push(renderVideo(root, layer, signal)); continue }
    if (layer.type === "svg") { disposers.push(renderSVG(root, layer)); continue }
    if (layer.type === "canvas2d" || layer.type === "particles") { disposers.push(renderCanvas2D(root, layer, signal)); continue }
    if (layer.type === "webgl") {
      disposers.push(renderWebGL(root, layer, signal).dispose)
      continue
    }
    if (layer.type === "webgpu") {
      let gone = false
      let inner = () => {}
      void renderWebGPU(root, layer, signal).then((h) => { if (gone) h.dispose(); else inner = h.dispose }).catch(() => {
        if (gone) return
        // fallback to webgl then css
        try { inner = renderWebGL(root, { ...layer, type: "webgl" }, signal).dispose }
        catch { inner = renderCss(root, { ...layer, type: "css", params: { background: String(layer.params?.fallbackColor ?? "#090b16") } }) }
      })
      disposers.push(() => { gone = true; inner() })
      continue
    }
    // postfx/unknown: safe css fallback
    if (layer.params?.background) disposers.push(renderCss(root, { ...layer, type: "css" }))
  }

  return {
    dispose() { for (const d of disposers.splice(0)) d() },
    pause() { signal.paused = true },
    resume() { if (!(reduced() && m.reducedMotion?.fallback === "pause")) signal.paused = false },
  }
}
