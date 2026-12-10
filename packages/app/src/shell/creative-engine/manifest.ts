export type CreativeLayerType =
  | "css"
  | "svg"
  | "canvas2d"
  | "webgl"
  | "webgpu"
  | "image"
  | "video"
  | "particles"
  | "postfx"

export type CreativeProfile = "economy" | "balanced" | "advanced" | "max"

export type CreativeBlend =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "soft-light"
  | "color-dodge"
  | "lighten"

export type CreativeLayer = {
  id: string
  type: CreativeLayerType
  visible?: boolean
  opacity?: number
  blend?: CreativeBlend
  x?: number
  y?: number
  scale?: number
  rotate?: number
  speed?: number
  interactive?: boolean
  params?: Record<string, unknown>
  src?: string
  shader?: string
}

export type CreativeManifest = {
  name: string
  version: string
  license?: string
  engine?: string
  profile?: CreativeProfile
  fps?: { target?: number; max?: number }
  reducedMotion?: { fallback?: "static-poster" | "pause" | "css-only" }
  layers: CreativeLayer[]
}

export function normalizeManifest(input: CreativeManifest): CreativeManifest {
  return {
    ...input,
    profile: input.profile ?? "balanced",
    fps: { target: input.fps?.target ?? 30, max: input.fps?.max ?? 60 },
    reducedMotion: { fallback: input.reducedMotion?.fallback ?? "static-poster" },
    layers: input.layers.map((layer, index) => ({
      opacity: 1,
      blend: "normal",
      visible: true,
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      speed: 1,
      interactive: false,
      ...layer,
      id: layer.id || `layer-${index + 1}`,
    })),
  }
}
