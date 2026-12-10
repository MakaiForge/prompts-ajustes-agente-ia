/**
 * The night-sky scenes drawn over the wallpaper: a galaxy band with nebula haze, vivid twinkling
 * stars, a glowing moon, shooting stars and drifting clouds. One transparent canvas, so the photo
 * behind the interface is never dimmed.
 */

export type SkyKind = "starfield" | "meteor" | "clouds"

export type SkyColors = {
  /** The moon's disc and halo. */
  moon: string
  /** Tiny twinkling stars. */
  star: string
  /** Soft cloud puffs. */
  cloud: string
  /** The bright head of a shooting star. */
  meteor: string
}

export const SKY_COLORS: SkyColors = {
  moon: "#fff3d6",
  star: "#ffffff",
  cloud: "#c8d4ff",
  meteor: "#bfe9ff",
}

export type SkyScene = {
  render(now: number): void
  resize(width: number, height: number): void
}

/** Deterministic pseudo-random in [0, 1) so stars keep their place across frames. */
function hash(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Star tints: most are white-hot, the rest lean blue, pink or gold so the field reads alive. */
const STAR_TINTS = ["#ffffff", "#ffffff", "#cfe0ff", "#ffd6ec", "#ffe9b8", "#bfe9ff"]

type Star = { x: number; y: number; r: number; phase: number; speed: number; tint: string; sparkle: boolean }
type Cloud = { x: number; y: number; scale: number; speed: number; alpha: number }
type Nebula = { x: number; y: number; r: number; color: string; alpha: number }

// The galaxy runs on a diagonal band; more stars cluster near its spine.
const GALAXY_ANGLE = -0.5

function buildStars(width: number, height: number): Star[] {
  const aspect = width / Math.max(1, height)
  const total = Math.max(120, Math.min(1400, Math.round((width * height) / 5200)))
  const stars: Star[] = []
  for (let index = 0; index < total; index++) {
    let x = hash(index * 3 + 1)
    let y = hash(index * 7 + 2)
    // Half the stars are pulled into the galaxy band so it reads as a dense river of light.
    if (index % 2 === 0) {
      const across = (hash(index * 5 + 9) - 0.5) * 0.34
      const along = (hash(index * 11 + 10) - 0.5) * 1.4
      const dx = along * Math.cos(GALAXY_ANGLE) - across * Math.sin(GALAXY_ANGLE)
      const dy = along * Math.sin(GALAXY_ANGLE) + across * Math.cos(GALAXY_ANGLE)
      x = Math.min(1, Math.max(0, 0.5 + dx / aspect))
      y = Math.min(1, Math.max(0, 0.5 + dy))
    }
    stars.push({
      x,
      y,
      r: 0.4 + hash(index * 13 + 3) * 1.7,
      phase: hash(index * 17 + 4) * Math.PI * 2,
      speed: 0.3 + hash(index * 19 + 5) * 2.2,
      tint: STAR_TINTS[Math.floor(hash(index * 23 + 6) * STAR_TINTS.length)]!,
      sparkle: hash(index * 29 + 7) > 0.86,
    })
  }
  return stars
}

function buildNebulae(width: number, height: number, colors: SkyColors): Nebula[] {
  const aspect = width / Math.max(1, height)
  void aspect
  return Array.from({ length: 7 }, (_, index) => {
    const along = (hash(index * 3 + 31) - 0.5) * 1.3
    const across = (hash(index * 7 + 32) - 0.5) * 0.18
    const dx = along * Math.cos(GALAXY_ANGLE) - across * Math.sin(GALAXY_ANGLE)
    const dy = along * Math.sin(GALAXY_ANGLE) + across * Math.cos(GALAXY_ANGLE)
    const palette = [colors.star, colors.meteor, colors.cloud, "#ff9bd2", "#9b7bff"]
    return {
      x: Math.min(1, Math.max(0, 0.5 + dx)),
      y: Math.min(1, Math.max(0, 0.5 + dy)),
      r: 0.14 + hash(index * 5 + 33) * 0.22,
      color: palette[index % palette.length]!,
      alpha: 0.04 + hash(index * 11 + 34) * 0.07,
    }
  })
}

function buildClouds(): Cloud[] {
  return Array.from({ length: 6 }, (_, index) => ({
    x: hash(index * 5 + 21),
    y: 0.12 + hash(index * 9 + 22) * 0.66,
    scale: 0.6 + hash(index * 3 + 23) * 0.9,
    speed: 0.004 + hash(index * 7 + 24) * 0.01,
    alpha: 0.05 + hash(index * 11 + 25) * 0.09,
  }))
}

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, elapsed: number) {
  ctx.save()
  const glow = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 4)
  glow.addColorStop(0, color)
  glow.addColorStop(0.16, color)
  glow.addColorStop(1, "transparent")
  ctx.globalAlpha = 0.18 + 0.06 * Math.sin(elapsed * 0.4)
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, radius * 4, 0, Math.PI * 2)
  ctx.fill()

  ctx.globalAlpha = 0.96
  const disc = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius)
  disc.addColorStop(0, "#ffffff")
  disc.addColorStop(0.5, color)
  disc.addColorStop(1, color)
  ctx.fillStyle = disc
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number, color: string) {
  ctx.save()
  ctx.globalAlpha = alpha
  const puffs: Array<[number, number, number]> = [
    [0, 0, 1],
    [-0.7, 0.15, 0.7],
    [0.7, 0.12, 0.8],
    [0.2, -0.25, 0.65],
  ]
  for (const [dx, dy, scale] of puffs) {
    const px = x + dx * size
    const py = y + dy * size
    const gradient = ctx.createRadialGradient(px, py, 0, px, py, size * scale)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, "transparent")
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(px, py, size * scale, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawGalaxy(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nebulae: Nebula[],
  elapsed: number,
) {
  ctx.save()
  ctx.globalCompositeOperation = "screen"
  for (let index = 0; index < nebulae.length; index++) {
    const nebula = nebulae[index]!
    const x = nebula.x * width + Math.sin(elapsed * 0.05 + index) * 6
    const y = nebula.y * height + Math.cos(elapsed * 0.04 + index) * 4
    const radius = nebula.r * Math.max(width, height)
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, nebula.color)
    gradient.addColorStop(1, "transparent")
    ctx.globalAlpha = nebula.alpha * (0.8 + 0.2 * Math.sin(elapsed * 0.3 + index))
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], width: number, height: number, elapsed: number) {
  for (const star of stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(elapsed * star.speed + star.phase)
    const alpha = 0.2 + 0.7 * twinkle
    const x = star.x * width
    const y = star.y * height
    ctx.globalAlpha = alpha
    ctx.fillStyle = star.tint
    ctx.beginPath()
    ctx.arc(x, y, star.r * (0.8 + 0.4 * twinkle), 0, Math.PI * 2)
    ctx.fill()
    if (star.sparkle && twinkle > 0.85) {
      const len = star.r * 4
      ctx.globalAlpha = (twinkle - 0.85) * 4
      ctx.strokeStyle = star.tint
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.moveTo(x - len, y)
      ctx.lineTo(x + len, y)
      ctx.moveTo(x, y - len)
      ctx.lineTo(x, y + len)
      ctx.stroke()
    }
  }
}

function drawMeteors(ctx: CanvasRenderingContext2D, width: number, height: number, elapsed: number, color: string) {
  const period = 2.4
  const last = Math.floor(elapsed / period)
  ctx.lineCap = "round"
  for (let index = last - 3; index <= last; index++) {
    const start = index * period + hash(index * 7 + 1) * period * 0.7
    const age = elapsed - start
    const life = 1.3
    if (age < 0 || age > life) continue
    const progress = age / life
    const angle = Math.PI / 4 + (hash(index * 3 + 2) * Math.PI) / 5
    const originX = hash(index * 5 + 3) * width
    const originY = hash(index * 11 + 4) * height * 0.4
    const distance = progress * Math.max(width, height) * 0.9
    const x = originX + Math.cos(angle) * distance
    const y = originY + Math.sin(angle) * distance
    const tail = 140 + hash(index * 13 + 6) * 90
    const tailX = x - Math.cos(angle) * tail
    const tailY = y - Math.sin(angle) * tail
    const gradient = ctx.createLinearGradient(tailX, tailY, x, y)
    gradient.addColorStop(0, "transparent")
    gradient.addColorStop(1, color)
    ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.95
    ctx.strokeStyle = gradient
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(tailX, tailY)
    ctx.lineTo(x, y)
    ctx.stroke()
    // A bright head so the streak reads as a shooting star, not a thin line.
    ctx.globalAlpha = Math.sin(progress * Math.PI)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function createSkyScene(
  canvas: HTMLCanvasElement,
  kind: SkyKind,
  dpr = Math.min(2, globalThis.devicePixelRatio || 1),
  colors: SkyColors = SKY_COLORS,
): SkyScene {
  const ctx = canvas.getContext("2d")
  let width = canvas.width / dpr
  let height = canvas.height / dpr
  let stars = buildStars(width, height)
  let nebulae = buildNebulae(width, height, colors)
  let clouds = buildClouds()
  const started = (globalThis.performance ?? Date).now()

  const resize = (w: number, h: number) => {
    width = w
    height = h
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    stars = buildStars(w, h)
    nebulae = buildNebulae(w, h, colors)
    clouds = buildClouds()
  }

  const render = (now: number) => {
    if (!ctx) return
    const elapsed = (now - started) / 1000
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    drawGalaxy(ctx, width, height, nebulae, elapsed)
    drawStars(ctx, stars, width, height, elapsed)

    if (kind !== "clouds") drawMoon(ctx, width * 0.8, height * 0.16, Math.min(width, height) * 0.055, colors.moon, elapsed)

    if (kind !== "starfield") {
      for (const cloud of clouds) {
        const x = (((cloud.x + elapsed * cloud.speed) % 1.2) - 0.1) * width
        drawCloud(ctx, x, cloud.y * height, 90 * cloud.scale, cloud.alpha, colors.cloud)
      }
    }

    if (kind === "meteor") drawMeteors(ctx, width, height, elapsed, colors.meteor)

    ctx.globalAlpha = 1
  }

  return { render, resize }
}
