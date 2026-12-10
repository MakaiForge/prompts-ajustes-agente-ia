// Headless quality sweep of the Sonic overlay: runs the real world and renderer for a scripted
// input sequence and checks the invariants a playable frame must keep, reporting the first frame
// that breaks each one instead of crashing on it. Used by quality.test.ts and by the `sonic` tool.
//
//   bun quality.ts [frames]
import { createWorld, levelHeight, levelWidth, step, type World } from "./world"
import { createFramebuffer, render } from "./render"
import { pixelX, pixelY } from "./physics"
import type { Input } from "./player"

export type QualityIssue = { frame: number; check: string; detail: string }

export type QualityReport = {
  frames: number
  /** Frames whose render produced at least one opaque pixel. */
  drawnFrames: number
  /** Total opaque pixels across all frames (a blank render would keep this at 0). */
  opaquePixels: number
  /** Distinct frame counts per animation id reached. */
  animations: number[]
  /** Final player pixel position. */
  end: { x: number; y: number }
  issues: QualityIssue[]
}

const noInput: Input = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false }

/** A deterministic scripted run: fall, walk right, jump while running, then idle. */
export function inputAt(frame: number): Input {
  if (frame < 30) return noInput
  if (frame < 210) return { ...noInput, right: true }
  if (frame < 240) return { ...noInput, right: true, jumpPressed: frame % 20 === 0, jumpHeld: true }
  return noInput
}

const finite = (value: number) => Number.isFinite(value)

export function sweep(frames = 360, size = { width: 320, height: 224 }): QualityReport {
  const world: World = createWorld()
  const fb = createFramebuffer(size.width, size.height)
  const issues: QualityIssue[] = []
  const animations = new Set<number>()
  let drawnFrames = 0
  let opaquePixels = 0

  // The same run twice must give the same result: the simulation has no hidden state.
  const signature = (w: World) => `${pixelX(w.player)}:${pixelY(w.player)}:${w.player.inertia}:${w.player.anim}`

  for (let frame = 0; frame < frames; frame++) {
    step(world, inputAt(frame))

    const x = pixelX(world.player)
    const y = pixelY(world.player)
    if (!finite(x) || !finite(y) || !finite(world.player.inertia))
      issues.push({ frame, check: "finite", detail: `player ${x},${y} inertia ${world.player.inertia}` })
    if (x < -32 || x > levelWidth + 32 || y < -64 || y > levelHeight + 64)
      issues.push({ frame, check: "in-level", detail: `player outside the level at ${x},${y}` })
    if (!finite(world.camera.x) || !finite(world.camera.y))
      issues.push({ frame, check: "camera", detail: `camera ${world.camera.x},${world.camera.y}` })

    animations.add(world.player.anim)

    render(world, fb)
    let opaque = 0
    for (let i = 3; i < fb.rgba.length; i += 4) if (fb.rgba[i] !== 0) opaque++
    opaquePixels += opaque
    if (opaque > 0) drawnFrames++
    else issues.push({ frame, check: "drawn", detail: "render produced no opaque pixels" })
  }

  // Determinism: a second identical run must end at the same state.
  const again = createWorld()
  for (let frame = 0; frame < frames; frame++) step(again, inputAt(frame))
  if (signature(again) !== signature(world))
    issues.push({ frame: frames, check: "deterministic", detail: `${signature(world)} != ${signature(again)}` })

  return {
    frames,
    drawnFrames,
    opaquePixels,
    animations: [...animations].sort((a, b) => a - b),
    end: { x: pixelX(world.player), y: pixelY(world.player) },
    issues,
  }
}

/** One line per issue class, or a short OK summary. */
export function describe(report: QualityReport): string {
  const counts = new Map<string, number>()
  for (const issue of report.issues) counts.set(issue.check, (counts.get(issue.check) ?? 0) + 1)
  const summary = `${report.frames} frames, ${report.drawnFrames} drawn, ${report.opaquePixels} opaque px, anims [${report.animations.join(",")}], end ${report.end.x},${report.end.y}`
  if (counts.size === 0) return "OK  " + summary
  const problems = [...counts].map(([check, count]) => `${check} x${count}`).join(", ")
  return "FAIL " + summary + "\n  " + problems + "\n  first: " + JSON.stringify(report.issues[0])
}

if (import.meta.main) {
  const frames = Number(process.argv[2] ?? 360)
  const report = sweep(frames)
  console.log(describe(report))
  process.exit(report.issues.length === 0 ? 0 : 1)
}
