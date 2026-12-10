import type { CreativeManifest } from "./manifest"

export const creativePresets: Record<string, CreativeManifest> = {
  nebula: {
    name: "nebula",
    version: "1.0.0",
    profile: "advanced",
    fps: { target: 30, max: 60 },
    layers: [
      { id: "bg", type: "css", params: { background: "radial-gradient(ellipse at 50% 40%, #3a1c5a 0%, #12081f 45%, #05060d 100%)" } },
      { id: "stars", type: "particles", opacity: 0.85, params: { count: 900, color: "rgba(210,190,255,0.85)", fps: 30 } },
      { id: "portal", type: "webgl", opacity: 0.9, blend: "screen", params: { fallbackColor: "transparent" } },
    ],
  },
  matrix: {
    name: "matrix",
    version: "1.0.0",
    profile: "balanced",
    fps: { target: 30, max: 60 },
    layers: [
      { id: "bg", type: "css", params: { background: "linear-gradient(180deg,#020804,#000)" } },
      { id: "rain", type: "canvas2d", opacity: 0.9, params: { count: 700, color: "rgba(80,255,140,0.75)", fps: 30 } },
    ],
  },
  cssAurora: {
    name: "css-aurora",
    version: "1.0.0",
    profile: "economy",
    layers: [
      { id: "bg", type: "css", params: { background: "linear-gradient(120deg,#0b1020,#102a43,#1b3a4b,#0b1020)", backgroundSize: "300% 300%", animation: "auroraShift 18s ease infinite" } },
    ],
  },
}
