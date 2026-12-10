// The level camera, ported from _inc/ScrollHoriz & ScrollVertical.asm
// (Sonic 1 REV00, FixBugs=0).
//
// The screen position is a pixel word; the per-frame movement is kept in 8.8
// fixed point (v_scrshiftx/v_scrshifty) for the level redraw.
import { s16 } from "./z80"

export type CameraState = {
  x: number
  y: number
  /** Horizontal shift this frame, 8.8 fixed point. */
  shiftX: number
  /** Vertical shift this frame. */
  shiftY: number
  /** Up/down look shift, $60 when centred. */
  lookShift: number
  left: number
  right: number
  top: number
  bottom: number
}

export function createCamera(x: number, y: number, bounds: { left: number; right: number; top: number; bottom: number }): CameraState {
  return {
    x,
    y,
    shiftX: 0,
    shiftY: 0,
    lookShift: 0x60,
    left: bounds.left,
    right: bounds.right,
    top: bounds.top,
    bottom: bounds.bottom,
  }
}

/** MoveScreenHoriz: keep Sonic 144-160px from the left edge, moving the camera at most 16px. */
export function moveScreenHoriz(cam: CameraState, sonicX: number) {
  const d0 = s16(sonicX - cam.x - (320 / 2 - 16))
  if ((d0 & 0xffff) < 0) {
    // bcs (FixBugs=0): unsigned compare, so a negative distance branches left.
    moveCamera(cam, d0)
    return
  }
  const d1 = s16(d0 - 16)
  if ((d1 & 0xffff) >= 0) {
    moveCamera(cam, d1)
    return
  }
  cam.shiftX = 0
}

function moveCamera(cam: CameraState, d0: number) {
  // Positive d0 caps at 16; negative is uncapped (FixBugs=0).
  let offset = d0
  if ((offset & 0xffff) < 0x8000 && offset >= 16) offset = 16
  let next = s16(cam.x + offset)
  if ((offset & 0xffff) < 0x8000) {
    if (next >= cam.right) next = cam.right
  } else {
    if (next <= cam.left) next = cam.left
  }
  const delta = s16(next - cam.x)
  cam.x = next
  cam.shiftX = s16(delta << 8)
}

/**
 * ScrollVertical: keep Sonic near the middle of the screen. The sweet spot is
 * wider in the air and narrower when looking up/down.
 */
export function scrollVertical(cam: CameraState, sonicY: number, rolling: boolean, inAir: boolean, inertia: number) {
  let d0 = s16(sonicY - cam.y)
  if (rolling) d0 = s16(d0 - 5)

  // Pass 1: decide the scroll step (or bail out).
  let step: number
  if (inAir) {
    d0 = s16(d0 + 32)
    d0 = s16(d0 - cam.lookShift)
    if ((d0 & 0xffff) >= 0x8000) {
      step = 16
    } else {
      const upper = s16(d0 - 64)
      if ((upper & 0xffff) < 0x8000) step = 16
      else {
        cam.shiftY = 0
        return
      }
    }
  } else {
    d0 = s16(d0 - cam.lookShift)
    if (d0 === 0) {
      cam.shiftY = 0
      return
    }
    if (cam.lookShift !== 0x60) {
      step = 2
    } else {
      let speed = s16(inertia)
      if (speed < 0) speed = s16(-speed)
      step = speed >= 0x800 ? 16 : 6
    }
  }

  // Pass 2: is Sonic outside the step-wide sweet spot?
  if (d0 > step) {
    scrollDown(cam, step)
  } else if (d0 < -step) {
    scrollUp(cam, step)
  } else {
    sweetSpot(cam, d0)
  }
}

function sweetSpot(cam: CameraState, d0: number) {
  const target = s16(d0 + cam.y)
  if (d0 < 0) topBoundary(cam, target)
  else bottomBoundary(cam, target)
}

function scrollUp(cam: CameraState, step: number) {
  topBoundary(cam, s16(cam.y - step))
}

function scrollDown(cam: CameraState, step: number) {
  bottomBoundary(cam, s16(cam.y + step))
}

function topBoundary(cam: CameraState, next: number) {
  let value = next
  if (value <= cam.top) {
    if (value <= -0x100) value &= 0x7ff
    else value = cam.top
  }
  setScreenY(cam, value)
}

function bottomBoundary(cam: CameraState, next: number) {
  let value = next
  if (value >= cam.bottom) {
    // subi.w #$800: bcs (borrow, unsigned) means "no wrap", so clamp to the boundary.
    const wrapped = s16(value - 0x800)
    if ((value & 0xffff) < 0x800) value = cam.bottom
    else value = wrapped
  }
  setScreenY(cam, value)
}

function setScreenY(cam: CameraState, value: number) {
  const old = cam.y
  cam.y = s16(value)
  cam.shiftY = s16((cam.y - old) << 8)
}
