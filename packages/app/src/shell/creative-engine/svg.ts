import type { CreativeLayer } from "./manifest"

export function renderSVG(root: HTMLElement, layer: CreativeLayer) {
  const wrap = document.createElement("div")
  wrap.style.position = "absolute"; wrap.style.inset = "0"
  wrap.style.opacity = String(layer.opacity ?? 1)
  wrap.style.mixBlendMode = (layer.blend ?? "normal") as string
  wrap.style.pointerEvents = layer.interactive ? "auto" : "none"
  const svg = String(layer.params?.svg ?? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2b1055"/><stop offset="100%" stop-color="#7597de"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`)
  // sanitize: remove scripts/foreignObject/on* handlers
  wrap.innerHTML = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
  root.appendChild(wrap)
  return () => wrap.remove()
}
