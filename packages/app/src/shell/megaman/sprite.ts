import sheetUrl from "../../../../../assets/megaman/x.png"
import animations from "./animations.json"
// [x, y] of every frame in x.png, taken from the sheet's own x.json: the sheet's cells are not
// on a regular grid, so a frame's position must come from this table, never from a formula.
import frameRects from "./frames.json"
// [minX, maxX] of the visible pixels of every frame, so the real silhouette can be aligned with
// the window edge (the 64x56 cells have empty margins around the body).
import frameBoundData from "./bounds.json"

/** One frame of x.png: every frame is 64x56, at the position frames.json gives for its index. */
export const FRAME_W = 64
export const FRAME_H = 56
/** On-screen scale of the sprite cells. */
export const SCALE = 2

/**
 * The real Mega Man X spritesheet, shipped in the repo's assets/megaman/ folder. Vite rewrites
 * this to a served or bundled URL in both dev and production.
 */
export const SPRITE_URL = sheetUrl

export type AnimationSpec = { frames: number[]; fps: number }
export type AnimationState = keyof typeof animations

/** Frame sequences and speeds, kept as data so a new state is a JSON entry, not code. */
export const ANIMATIONS = animations as Record<AnimationState, AnimationSpec>

/** Horizontal span of the visible pixels of a frame, in sheet pixels. */
export function frameBounds(frame: number): [number, number] {
  const bounds = (frameBoundData as [number, number][])[frame]
  return bounds ? [bounds[0], bounds[1]] : [0, FRAME_W - 1]
}

/** The frame an animation shows at `time` seconds into it. */
export function frameAt(state: AnimationState, time: number): number {
  const animation = ANIMATIONS[state]
  const index = Math.floor(time * animation.fps) % animation.frames.length
  return animation.frames[index]!
}

/**
 * Draws one frame of the sheet as crisp pixels. `x`/`y` are the top-left corner on screen and
 * `facing` mirrors the sprite horizontally.
 */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  frame: number,
  x: number,
  y: number,
  facing: 1 | -1,
  scale = SCALE,
) {
  const [sx, sy] = frameRects[frame] ?? [0, 0]
  const w = FRAME_W * scale
  const h = FRAME_H * scale

  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (facing === -1) {
    ctx.translate(x + w, y)
    ctx.scale(-1, 1)
    ctx.drawImage(image, sx, sy, FRAME_W, FRAME_H, 0, 0, w, h)
  } else {
    ctx.drawImage(image, sx, sy, FRAME_W, FRAME_H, x, y, w, h)
  }
  ctx.restore()
}
