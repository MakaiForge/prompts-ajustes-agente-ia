// Sonic's physics, ported line by line from s1disasm (Sonic 1 REV00, FixBugs=0):
//   _incObj/01 Sonic.asm, _incObj/Sonic AnglePos.asm, _incObj/Sonic Collision.asm,
//   _inc/Math.asm (CalcAngle, CalcSine), _inc/Objects.asm (SpeedToPos, ObjectFall).
//
// Positions are 16.16 fixed point longs (the 68000 keeps obX/obY as longs and
// moves speeds up by 8 bits); speeds, inertia and angles are 16-bit words and
// bytes. Everything is kept in the same representation as the ROM so the
// arithmetic wraps exactly the same way.
import { asl, divu, mulsw, s16 } from "./z80"
import { calcSine } from "./sine"
import {
  sonicFindCeilingQuick,
  sonicFindFloorQuick,
  sonicFindWallLeftQuick,
  sonicFindWallRightQuick,
  sonicHeight,
  sonicWidth,
} from "./collision"

// --- Constants (_Constants.asm, 01 Sonic.asm) ------------------------------
export const maxSpeed = 0x600
export const acceleration = 0xc
export const deceleration = 0x80
export const jumpSpeed = 0x680
export const gravity = 0x38
export const screenWidth = 320
export const screenHeight = 224

// --- Status bits (_Constants.asm) ------------------------------------------
export const XFLIP = 1 << 0
export const IN_AIR = 1 << 1
export const ROLLING = 1 << 2
export const ROLLJUMPING = 1 << 4
export const PUSHING = 1 << 5
export const UNDERWATER = 1 << 6

// --- Animation ids (_anim/Sonic.asm) ---------------------------------------
export const id_Walk = 0x00
export const id_Run = 0x01
export const id_Roll = 0x02
export const id_Roll2 = 0x03
export const id_Push = 0x04
export const id_Wait = 0x05
export const id_Balance = 0x06
export const id_LookUp = 0x07
export const id_Duck = 0x08
export const id_Stop = 0x0d

/** The part of Sonic's object state that the physics touches. */
export type PlayerState = {
  /** X position in 16.16 fixed point (obX is a long). */
  x: number
  /** Y position in 16.16 fixed point. */
  y: number
  /** Horizontal speed, pixels per frame (word). */
  velX: number
  /** Vertical speed, pixels per frame (word). */
  velY: number
  /** Ground speed along the floor (word). */
  inertia: number
  /** Floor angle under Sonic (byte). */
  angle: number
  /** Status bitfield (XFLIP, IN_AIR, ROLLING, ...). */
  status: number
  anim: number
  prevAni: number
  frame: number
  aniFrame: number
  timeFrame: number
  /** Render flip flags (spriteXflip/spriteYflip), set by the animator. */
  renderFlags: number
  jumping: boolean
  /** Hitbox half-width and half-height (bytes). */
  width: number
  height: number
  locktime: number
  stickToConvex: boolean
  angleRight: number
  angleLeft: number
  /** Per-side floor angles written by the collision probes (v_anglebuffer/2). */
  angleRightBuffer: number
  angleLeftBuffer: number
  /** Vertical camera shift, $60 when centred (v_lookshift). */
  lookShift: number
  /** Level boundaries in pixels (v_limitleft2/right2/btm2 for GHZ Act 1). */
  levelLeft: number
  levelRight: number
  levelBottom: number
  /** Sonic fell out of the level. */
  dead: boolean
}

/** Buttons for one frame; jumpPressed is the edge, jumpHeld the level. */
export type Input = {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
  jumpPressed: boolean
  jumpHeld: boolean
}

export function createState(x: number, y: number): PlayerState {
  return {
    x: x << 16,
    y: y << 16,
    velX: 0,
    velY: 0,
    inertia: 0,
    angle: 0,
    status: 0,
    anim: id_Wait,
    prevAni: 0,
    frame: 0,
    aniFrame: 0,
    timeFrame: 0,
    renderFlags: 0,
    jumping: false,
    width: sonicWidth,
    height: sonicHeight,
    locktime: 0,
    stickToConvex: false,
    angleRight: 0,
    angleLeft: 0,
    angleRightBuffer: 0,
    angleLeftBuffer: 0,
    lookShift: 0x60,
    levelLeft: 0,
    levelRight: 0x24bf,
    levelBottom: 0x300,
    dead: false,
  }
}

/** The integer pixel of a 16.16 position, as move.w reads the high word. */
export function pixelX(p: PlayerState) {
  return s16((p.x >> 16) & 0xffff)
}
export function pixelY(p: PlayerState) {
  return s16((p.y >> 16) & 0xffff)
}

/** Sonic's hitbox for the collision probes (centre + half extents). */
export function box(p: PlayerState) {
  return { x: pixelX(p), y: pixelY(p), width: p.width, height: p.height }
}

// --- Exact angle table for CalcAngle (_inc/Math.asm) -----------------------
let angleTable: Uint8Array | null = null
export function setAngleTable(data: Uint8Array) {
  angleTable = data
}

function angleData(index: number): number {
  if (!angleTable) throw new Error("angle table not loaded")
  return angleTable[index & 0xff] ?? 0
}

/**
 * CalcAngle (Math.asm): the angle of a vector, in 256-step units.
 * d1 is the X distance and d2 the Y distance, both words.
 */
export function calcAngle(d1: number, d2: number) {
  let d3 = s16(d1)
  let d4 = s16(d2)
  if ((s16(d3) | s16(d4)) === 0) return 0x40
  d4 = s16(d2)
  if (d3 < 0) d3 = s16(-d3)
  if (d4 < 0) d4 = s16(-d4)
  let d0: number
  if (d4 >= d3) {
    const quotient = divu(asl(d3, 8), d4)
    d0 = s16(0x40 - angleData(quotient))
  } else {
    const quotient = divu(asl(d4, 8), d3)
    d0 = angleData(quotient)
  }
  if (s16(d1) < 0) d0 = s16(-d0 + 0x80)
  if (s16(d2) < 0) d0 = s16(-d0 + 0x100)
  return d0 & 0xff
}

// --- Position updates -----------------------------------------------------
const long = (value: number) => value | 0

/** SpeedToPos: x += velX << 8, y += velY << 8 (16.16 fixed point). */
export function speedToPos(p: PlayerState) {
  p.x = long(p.x + (s16(p.velX) << 8))
  p.y = long(p.y + (s16(p.velY) << 8))
}

/** ObjectFall: SpeedToPos plus gravity applied to the vertical speed first. */
export function objectFall(p: PlayerState) {
  const d0 = s16(p.velY)
  p.velY = s16(p.velY + gravity)
  p.x = long(p.x + (s16(p.velX) << 8))
  p.y = long(p.y + (s16(d0) << 8))
}

// --- Small 68000 idioms ----------------------------------------------------
/** bcc after sub.w: true when the subtraction did not borrow. */
const noBorrow = (a: number, b: number) => (a & 0xffff) >= (b & 0xffff)
/** bcc after add.w: true when the addition did not carry out of 16 bits. */
const noCarry = (a: number, b: number) => (a & 0xffff) + (b & 0xffff) <= 0xffff
/** cmpi.w #limit,d0 followed by blt (signed). */
const signedLess = (a: number, b: number) => s16(a) < s16(b)
/** asl.w #n on a word. */
const aslWord = (value: number, bits: number) => s16(asl(value, bits, 16))

// --- Ground movement (Sonic_Move ... Sonic_CheckDpadLetGo) -----------------
/** Inertia toward a direction, as Sonic_Move's accelerate/decelerate pair: a plain helper for the player object. */
export function move(
  inertia: number,
  direction: -1 | 0 | 1,
  facing: 1 | -1,
  maximum = maxSpeed,
  accel = acceleration,
  decel = deceleration,
) {
  let next = inertia
  let nextFacing = facing
  if (direction !== 0) {
    nextFacing = direction
    if (next < 0 && direction > 0) next += decel
    else if (next > 0 && direction < 0) next -= decel
    else next += direction * accel
    if (next > maximum) next = maximum
    if (next < -maximum) next = -maximum
  }
  return { inertia: next, facing: nextFacing }
}

export function sonicMove(p: PlayerState, input: Input) {
  const d6 = maxSpeed
  const d5 = acceleration
  const d4 = deceleration

  if (p.locktime > 0) {
    // bra.w Sonic_ResetScr: skip the D-Pad input and the standing block entirely.
    sonicResetScr(p)
  } else {
    if (input.left) sonicMoveLeft(p, d5, d4, d6)
    if (input.right) sonicMoveRight(p, d5, d4, d6)

    const snapped = ((p.angle + 0x20) & 0xc0) & 0xff
    if (snapped !== 0 || p.inertia !== 0) {
      sonicResetScr(p)
    } else {
      p.status &= ~PUSHING
      p.anim = id_Wait
      // The balance animation needs other objects, so it is not reproduced here.
      if (input.up) {
        p.anim = id_LookUp
        if (p.lookShift !== 0xc8) p.lookShift = s16(p.lookShift + 2)
      } else if (input.down) {
        p.anim = id_Duck
        if (p.lookShift !== 8) p.lookShift = s16(p.lookShift - 2)
      } else {
        sonicResetScr(p)
      }
    }
  }
  sonicCheckDpadLetGo(p, input, d5)
  sonicAngleSpeed(p)
  sonicWallSpeedAdjust(p)
}

function sonicMoveLeft(p: PlayerState, d5: number, d4: number, d6: number) {
  let d0 = s16(p.inertia)
  if (d0 === 0 || d0 < 0) {
    const wasFlipped = (p.status & XFLIP) !== 0
    p.status |= XFLIP
    if (!wasFlipped) {
      p.status &= ~PUSHING
      p.prevAni = id_Run
    }
    d0 = s16(d0 - d5)
    const d1 = s16(-d6)
    if (signedLess(d1, d0)) {
      // not capped yet
    } else {
      d0 = d1
    }
    p.inertia = d0
    p.anim = id_Walk
    return
  }
  // Changed direction: decelerate.
  d0 = s16(d0 - d4)
  if (!noBorrow(s16(p.inertia), d4)) d0 = -0x80
  p.inertia = d0
  // The ROM compares the angle in the low byte against the remaining speed in
  // the high byte (the d0 overwrite bug with FixBugs=0).
  const d0w = s16((d0 & 0xff00) | ((p.angle + 0x20) & 0xc0 & 0xff))
  if ((d0w & 0xff) !== 0) return
  if (signedLess(d0w, 0x400)) return
  p.anim = id_Stop
  p.status &= ~XFLIP
}

function sonicMoveRight(p: PlayerState, d5: number, d4: number, d6: number) {
  let d0 = s16(p.inertia)
  if (d0 >= 0) {
    const wasFlipped = (p.status & XFLIP) !== 0
    p.status &= ~XFLIP
    if (wasFlipped) {
      p.status &= ~PUSHING
      p.prevAni = id_Run
    }
    d0 = s16(d0 + d5)
    if (signedLess(d0, d6)) {
      // not capped yet
    } else {
      d0 = d6
    }
    p.inertia = d0
    p.anim = id_Walk
    return
  }
  d0 = s16(d0 + d4)
  if (!noCarry(s16(p.inertia), d4)) d0 = 0x80
  p.inertia = d0
  const d0w = s16((d0 & 0xff00) | ((p.angle + 0x20) & 0xc0 & 0xff))
  if ((d0w & 0xff) !== 0) return
  if (s16(d0w) > s16(-0x400)) return
  p.anim = id_Stop
  p.status |= XFLIP
}

function sonicResetScr(p: PlayerState) {
  if (p.lookShift === 0x60) return
  if (p.lookShift >= 0x60) {
    p.lookShift = s16(p.lookShift - 2)
  } else {
    p.lookShift = s16(p.lookShift + 4)
    p.lookShift = s16(p.lookShift - 2)
  }
}

function sonicCheckDpadLetGo(p: PlayerState, input: Input, d5: number) {
  if (input.left || input.right) return
  let d0 = s16(p.inertia)
  if (d0 === 0) return
  if (d0 < 0) {
    d0 = s16(d0 + d5)
    if (!noCarry(s16(p.inertia), d5)) d0 = 0
  } else {
    d0 = s16(d0 - d5)
    if (!noBorrow(s16(p.inertia), d5)) d0 = 0
  }
  p.inertia = d0
}

function sonicAngleSpeed(p: PlayerState) {
  const { x: cosine, y: sine } = calcSine(p.angle)
  p.velX = s16(mulsw(cosine, p.inertia) >> 8)
  p.velY = s16(mulsw(sine, p.inertia) >> 8)
}

function sonicWallSpeedAdjust(p: PlayerState) {
  let d0 = s16(p.angle + 0x40) & 0xff
  if ((d0 & 0x80) !== 0) return
  let d1 = 0x40
  if (p.inertia === 0) return
  if (p.inertia < 0) {
    // keep d1 = $40
  } else {
    d1 = s16(-0x40)
  }
  d0 = s16(p.angle + d1) & 0xff
  const probe = sonicCalcRoomAhead(p, d0)
  if (probe >= 0) return
  const distance = s16(aslWord(probe, 8))
  d0 = ((p.angle + d1 + 0x20) & 0xc0) & 0xff
  if (d0 === 0) {
    p.velY = s16(p.velY + distance)
  } else if (d0 === 0x40) {
    p.velX = s16(p.velX - distance)
    p.status |= PUSHING
    p.inertia = 0
  } else if (d0 === 0x80) {
    p.velY = s16(p.velY - distance)
  } else {
    p.velX = s16(p.velX + distance)
    p.status |= PUSHING
    p.inertia = 0
  }
}

/** Sonic_CalcRoomAhead: distance to the wall in front, in the given direction. */
function sonicCalcRoomAhead(p: PlayerState, angle: number): number {
  const px = s16((long(p.x + (s16(p.velX) << 8)) >> 16) & 0xffff)
  const py = s16((long(p.y + (s16(p.velY) << 8)) >> 16) & 0xffff)
  let d0 = angle & 0xff
  const d1 = d0
  if (((d0 + 0x20) & 0x80) === 0) {
    // .floor_or_left: angle is $00-$1F or $E0-$FF
    d0 = d1
    if ((d0 & 0x80) !== 0) d0 = (d0 + 1) & 0xff
    d0 = (d0 + 0x1f) & 0xff
  } else {
    // angle is $20-$DF
    d0 = d1
    if ((d0 & 0x80) === 0) d0 = (d0 - 1) & 0xff
    d0 = (d0 + 0x20) & 0xff
  }
  d0 &= 0xc0
  if (d0 === 0) return sonicFindFloorQuick(px, py).d1
  if (d0 === 0x80) return sonicFindCeilingQuick(px, py).d1
  let y = py
  if ((d1 & 0x38) === 0) y = s16(y + 8)
  if (d0 === 0x40) return sonicFindWallLeftQuick(px, y).d1
  return sonicFindWallRightQuick(px, y).d1
}


