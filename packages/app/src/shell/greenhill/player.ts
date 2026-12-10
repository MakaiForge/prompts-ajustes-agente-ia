// Sonic as a player object, ported from _incObj/01 Sonic.asm and
// _incObj/Sonic AnglePos.asm (Sonic 1 REV00, FixBugs=0).
//
// Sonic_Control dispatches on (status & (in_air|rolling)) into one of four
// modes (normal, jump, roll, jump-while-rolling). Each mode is a fixed sequence
// of subroutines, reproduced here in the same order. All arithmetic keeps the
// 68000's 16-bit words: positions are 16.16 longs, speeds and inertia words.
import { asl, asr, mulsw, s8, s16 } from "./z80"
import { calcSine } from "./sine"
import {
  sonicFindCeiling,
  sonicFindCeilingQuick,
  sonicFindFloor,
  sonicFindFloorQuick,
  sonicFindWallLeft,
  sonicFindWallLeftQuick,
  sonicFindWallRight,
  sonicFindWallRightQuick,
  sonicHeight,
  sonicRollHeight,
  sonicRollWidth,
  sonicWidth,
  sonicCalcHeadroom,
} from "./collision"
import { calcAngle, objectFall, speedToPos, type Input, type PlayerState } from "./physics"

export type { Input, PlayerState } from "./physics"

// --- Status bits (_Constants.asm) ------------------------------------------
const XFLIP = 1 << 0
const IN_AIR = 1 << 1
const ROLLING = 1 << 2
const ROLLJUMPING = 1 << 4
const PUSHING = 1 << 5
const UNDERWATER = 1 << 6

// --- Animation ids (_anim/Sonic.asm) ---------------------------------------
const id_Walk = 0x00
const id_Run = 0x01
const id_Roll = 0x02
const id_Wait = 0x05

// --- Speeds (_Constants.asm, via variables) -------------------------------
export const sonMaxSpeed = 0x600
export const sonAcceleration = 0xc
export const sonDeceleration = 0x80
export const sonJumpSpeed = 0x680
const gravity = 0x38

/** The 16-bit pixel of a 16.16 position, as move.w reads the high word. */
const hi = (long: number) => s16((long >> 16) & 0xffff)
/** Replaces the high word of a 16.16 long (move.w on the high word, keeping the low word). */
const setHi = (long: number, word: number) => ((s16(word) << 16) | (long & 0xffff)) | 0

// --- Entry point ----------------------------------------------------------
/**
 * One frame of Sonic_Control. Returns the player state, already updated in place.
 * v_jpadhold2 is the held buttons and v_jpadpress2 the newly pressed ones.
 */
export function updatePlayer(p: PlayerState, input: Input): void {
  const status = p.status & (IN_AIR | ROLLING)
  if (status === 0) mdNormal(p, input)
  else if (status === IN_AIR) mdJump(p, input)
  else if (status === ROLLING) mdRoll(p, input)
  else mdJump2(p, input)

  // ---- tail of Sonic_Control ----
  p.angleRight = p.angleRightBuffer & 0xff
  p.angleLeft = p.angleLeftBuffer & 0xff
  // Sonic_Animate runs in animate.ts; Sonic_Loops and Sonic_LoadGfx are render
  // concerns (see the overlay).
}

// --- Sonic_Modes ----------------------------------------------------------
function mdNormal(p: PlayerState, input: Input) {
  // bsr Sonic_Jump: on a jump it does addq.l #4,sp, skipping the rest of the mode.
  if (sonicJump(p, input)) return
  sonicSlopeResistWalk(p)
  sonicMove(p, input)
  sonicRoll(p, input)
  sonicLevelBound(p)
  speedToPos(p)
  sonicAnglePos(p)
  sonicSlopeRepel(p)
}

function mdRoll(p: PlayerState, input: Input) {
  if (sonicJump(p, input)) return
  sonicSlopeResistRoll(p)
  sonicRollSpeed(p, input)
  sonicLevelBound(p)
  speedToPos(p)
  sonicAnglePos(p)
  sonicSlopeRepel(p)
}

function mdJump(p: PlayerState, input: Input) {
  sonicJumpHeight(p, input)
  sonicJumpDirection(p, input)
  sonicLevelBound(p)
  objectFall(p)
  if ((p.status & UNDERWATER) !== 0) p.velY = s16(p.velY - (gravity - 0x10))
  sonicJumpAngle(p)
  sonicFloor(p)
}

function mdJump2(p: PlayerState, input: Input) {
  sonicJumpHeight(p, input)
  sonicJumpDirection(p, input)
  sonicLevelBound(p)
  objectFall(p)
  if ((p.status & UNDERWATER) !== 0) p.velY = s16(p.velY - (gravity - 0x10))
  sonicJumpAngle(p)
  sonicFloor(p)
}

// --- Sonic_Jump -----------------------------------------------------------
/** Returns true when Sonic actually jumped (the caller must then stop the mode). */
function sonicJump(p: PlayerState, input: Input): boolean {
  if (!input.jumpPressed) return false
  const headroom = sonicCalcHeadroom({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height }, (p.angle + 0x80) & 0xff)
  if (headroom.d1 < 6) return false

  let d2 = sonJumpSpeed
  if ((p.status & UNDERWATER) !== 0) d2 = sonJumpSpeed - 0x300
  const { x: cosine, y: sine } = calcSine((p.angle - 0x40) & 0xff)
  p.velX = s16(p.velX + (mulsw(d2, cosine) >> 8))
  p.velY = s16(p.velY + (mulsw(d2, sine) >> 8))
  p.status |= IN_AIR
  p.status &= ~PUSHING
  p.jumping = true
  p.stickToConvex = false

  // (FixBugs=0) & (UnusedOptimization=0): reset the hitbox to standing first...
  p.height = sonicHeight
  p.width = sonicWidth
  if ((p.status & ROLLING) !== 0) {
    p.status |= ROLLJUMPING
    return true
  }
  // ...then, if not already rolling, switch to the ball.
  p.height = sonicRollHeight
  p.width = sonicRollWidth
  p.anim = id_Roll
  p.status |= ROLLING
  p.y = (p.y + ((sonicHeight - sonicRollHeight) << 16)) | 0
  return true
}

// --- Sonic_JumpHeight -----------------------------------------------------
function sonicJumpHeight(p: PlayerState, input: Input) {
  if (p.jumping) {
    let cap = -0x400
    if ((p.status & UNDERWATER) !== 0) cap = -0x200
    // cmp.w velY,cap / ble .return: only when Sonic is rising faster than the cap.
    if (cap > p.velY) {
      if (!input.jumpHeld) p.velY = cap
    }
    return
  }
  if (p.velY < -0xfc0) p.velY = -0xfc0
}

// --- Sonic_JumpDirection --------------------------------------------------
function sonicJumpDirection(p: PlayerState, input: Input) {
  const d6 = sonMaxSpeed
  const d5 = s16(sonAcceleration << 1)
  if ((p.status & ROLLJUMPING) !== 0) {
    sonicResetScr(p)
    sonicAirDrag(p)
    return
  }
  let d0 = p.velX
  if (input.left) {
    p.status |= XFLIP
    d0 = s16(d0 - d5)
    const d1 = s16(-d6)
    if (d0 <= d1) d0 = d1
  }
  if (input.right) {
    p.status &= ~XFLIP
    d0 = s16(d0 + d5)
    if (d0 >= d6) d0 = d6
  }
  p.velX = d0
  sonicResetScr(p)
  sonicAirDrag(p)
}

function sonicAirDrag(p: PlayerState) {
  if (p.velY < -0x400) return
  const d0 = p.velX
  const d1 = s16(d0 >> 5)
  if (d1 === 0) return
  let next: number
  if (d1 > 0) {
    next = s16(d0 - d1)
    if (next < 0) next = 0
  } else {
    next = s16(d0 - d1)
    if (next > 0) next = 0
  }
  p.velX = next
}

// --- Sonic_JumpAngle ------------------------------------------------------
function sonicJumpAngle(p: PlayerState) {
  let d0 = p.angle & 0xff
  if (d0 === 0) return
  if (d0 < 0x80) {
    const before = d0
    d0 = (d0 - 2) & 0xff
    if ((before & 0xff) - 2 < 0) d0 = 0
    p.angle = d0
    return
  }
  const before = d0
  d0 = (d0 + 2) & 0xff
  if ((before + 2) > 0xff) d0 = 0
  p.angle = d0
}

// --- Sonic_LevelBound -----------------------------------------------------
function sonicLevelBound(p: PlayerState) {
  const predicted = hi(p.x + (s16(p.velX) << 8))
  const left = s16(p.levelLeft + 16)
  if (left > predicted) {
    p.x = setHi(p.x, p.levelLeft)
    p.velX = 0
    p.inertia = 0
  } else {
    const right = s16(p.levelRight + 320 - 24 + 64)
    if (right <= predicted) {
      p.x = setHi(p.x, right)
      p.velX = 0
      p.inertia = 0
    }
  }
  const bottom = s16(p.levelBottom + 224)
  if (bottom < hi(p.y)) p.dead = true
}

// --- Sonic_SlopeResistWalk / Roll ------------------------------------------
function sonicSlopeResistWalk(p: PlayerState) {
  if (((p.angle + 0x60) & 0xff) >= 0xc0) return
  const d0 = s16((mulsw(calcSine(p.angle).y, 0x20) >> 8))
  if (p.inertia === 0) return
  if (p.inertia < 0) {
    p.inertia = s16(p.inertia + d0)
    return
  }
  if (d0 === 0) return
  p.inertia = s16(p.inertia + d0)
}

function sonicSlopeResistRoll(p: PlayerState) {
  if (((p.angle + 0x60) & 0xff) >= 0xc0) return
  let d0 = s16((mulsw(calcSine(p.angle).y, 0x50) >> 8))
  if (p.inertia < 0) {
    if (d0 < 0) d0 = s16(d0 >> 2)
    p.inertia = s16(p.inertia + d0)
    return
  }
  if (d0 >= 0) {
    p.inertia = s16(p.inertia + d0)
    return
  }
  d0 = s16(d0 >> 2)
  p.inertia = s16(p.inertia + d0)
}

// --- Sonic_SlopeRepel -----------------------------------------------------
function sonicSlopeRepel(p: PlayerState) {
  if (p.stickToConvex) return
  if (p.locktime !== 0) {
    p.locktime = s16(p.locktime - 1)
    return
  }
  if ((((p.angle + 0x20) & 0xc0) & 0xff) === 0) return
  let d0 = p.inertia
  if (d0 < 0) d0 = s16(-d0)
  if (d0 >= 0x280) return
  p.inertia = 0
  p.status |= IN_AIR
  p.locktime = 30
}

// --- Sonic_Move -----------------------------------------------------------
function sonicMove(p: PlayerState, input: Input) {
  const d6 = sonMaxSpeed
  const d5 = sonAcceleration
  const d4 = sonDeceleration
  if (p.locktime !== 0) {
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
      // The balance animation needs other objects; LookUp/Duck are kept.
      if (input.up) {
        p.anim = 0x07
        if (p.lookShift !== 0xc8) p.lookShift = s16(p.lookShift + 2)
      } else if (input.down) {
        p.anim = 0x08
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
    if (d0 <= d1) d0 = d1
    p.inertia = d0
    p.anim = id_Walk
    return
  }
  d0 = s16(d0 - d4)
  if ((p.inertia & 0xffff) < (d4 & 0xffff)) d0 = -0x80
  p.inertia = d0
  // (FixBugs=0) The d0 overwrite bug: angle replaces the low byte of the speed.
  const d0w = s16((d0 & 0xff00) | (((p.angle + 0x20) & 0xc0) & 0xff))
  if ((d0w & 0xff) !== 0) return
  if (d0w < 0x400) return
  p.anim = 0x0d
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
    if (d0 >= d6) d0 = d6
    p.inertia = d0
    p.anim = id_Walk
    return
  }
  d0 = s16(d0 + d4)
  if ((p.inertia & 0xffff) + (d4 & 0xffff) > 0xffff) d0 = 0x80
  p.inertia = d0
  const d0w = s16((d0 & 0xff00) | (((p.angle + 0x20) & 0xc0) & 0xff))
  if ((d0w & 0xff) !== 0) return
  if (d0w > -0x400) return
  p.anim = 0x0d
  p.status |= XFLIP
}

function sonicResetScr(p: PlayerState) {
  if (p.lookShift === 0x60) return
  if (p.lookShift >= 0x60) {
    p.lookShift = s16(p.lookShift - 2)
    return
  }
  p.lookShift = s16(p.lookShift + 4)
  p.lookShift = s16(p.lookShift - 2)
}

function sonicCheckDpadLetGo(p: PlayerState, input: Input, d5: number) {
  if (input.left || input.right) return
  let d0 = s16(p.inertia)
  if (d0 === 0) return
  if (d0 < 0) {
    const before = d0
    d0 = s16(d0 + d5)
    if ((before & 0xffff) + (d5 & 0xffff) > 0xffff) d0 = 0
  } else {
    const before = d0
    d0 = s16(d0 - d5)
    if ((before & 0xffff) < (d5 & 0xffff)) d0 = 0
  }
  p.inertia = d0
}

function sonicAngleSpeed(p: PlayerState) {
  const { x: cosine, y: sine } = calcSine(p.angle)
  p.velX = s16(mulsw(p.inertia, cosine) >> 8)
  p.velY = s16(mulsw(p.inertia, sine) >> 8)
}

function sonicWallSpeedAdjust(p: PlayerState) {
  if (((p.angle + 0x40) & 0xff) >= 0x80) return
  let d1 = 0x40
  if (p.inertia === 0) return
  if (p.inertia > 0) d1 = s16(-0x40)
  const direction = (p.angle + d1) & 0xff
  const probe = sonicCalcRoomAhead(p, direction).d1
  if (probe >= 0) return
  const distance = s16(asl(probe, 8, 16))
  const snapped = ((p.angle + d1 + 0x20) & 0xc0) & 0xff
  if (snapped === 0) {
    p.velY = s16(p.velY + distance)
  } else if (snapped === 0x40) {
    p.velX = s16(p.velX - distance)
    p.status |= PUSHING
    p.inertia = 0
  } else if (snapped === 0x80) {
    p.velY = s16(p.velY - distance)
  } else {
    p.velX = s16(p.velX + distance)
    p.status |= PUSHING
    p.inertia = 0
  }
}

function sonicCalcRoomAhead(p: PlayerState, angle: number) {
  const px = hi(p.x + (s16(p.velX) << 8))
  const py = hi(p.y + (s16(p.velY) << 8))
  p.angleRightBuffer = angle
  p.angleLeftBuffer = angle
  const d1 = angle & 0xff
  let d0: number
  if (((d1 + 0x20) & 0x80) === 0) {
    d0 = d1
    if ((d0 & 0x80) !== 0) d0 = (d0 + 1) & 0xff
    d0 = (d0 + 0x1f) & 0xff
  } else {
    d0 = d1
    if ((d0 & 0x80) === 0) d0 = (d0 - 1) & 0xff
    d0 = (d0 + 0x20) & 0xff
  }
  d0 &= 0xc0
  if (d0 === 0) return sonicFindFloorQuick(px, py)
  if (d0 === 0x80) return sonicFindCeilingQuick(px, py)
  let y = py
  if ((d1 & 0x38) === 0) y = s16(y + 8)
  if (d0 === 0x40) return sonicFindWallLeftQuick(px, y)
  return sonicFindWallRightQuick(px, y)
}

// --- Sonic_Roll -----------------------------------------------------------
function sonicRoll(p: PlayerState, input: Input) {
  let d0 = s16(p.inertia)
  if (d0 < 0) d0 = s16(-d0)
  if (d0 < 0x80) return
  if (input.left || input.right) return
  if (!input.down) return
  sonicChkRoll(p)
}

function sonicChkRoll(p: PlayerState) {
  if ((p.status & ROLLING) !== 0) return
  p.status |= ROLLING
  p.height = sonicRollHeight
  p.width = sonicRollWidth
  p.anim = id_Roll
  p.y = (p.y + ((sonicHeight - sonicRollHeight) << 16)) | 0
  if (p.inertia === 0) p.inertia = 0x200
}

// --- Sonic_RollSpeed ------------------------------------------------------
function sonicRollSpeed(p: PlayerState, input: Input) {
  const d5 = s16(sonAcceleration >> 1)
  const d4 = s16(sonDeceleration >> 2)

  if (p.locktime === 0) {
    if (input.left) sonicRollLeft(p, d4)
    if (input.right) sonicRollRight(p, d4)
  }
  let d0 = s16(p.inertia)
  if (d0 !== 0) {
    if (d0 < 0) {
      const before = d0
      d0 = s16(d0 + d5)
      if ((before & 0xffff) + (d5 & 0xffff) > 0xffff) d0 = 0
    } else {
      const before = d0
      d0 = s16(d0 - d5)
      if ((before & 0xffff) < (d5 & 0xffff)) d0 = 0
    }
    p.inertia = d0
  }
  if (p.inertia === 0) {
    p.status &= ~ROLLING
    p.height = sonicHeight
    p.width = sonicWidth
    p.anim = id_Wait
    p.y = (p.y - ((sonicHeight - sonicRollHeight) << 16)) | 0
  }
  sonicAngledRollSpeed(p)
}

function sonicRollLeft(p: PlayerState, d4: number) {
  const d0 = s16(p.inertia)
  if (d0 === 0 || d0 < 0) {
    p.status |= XFLIP
    p.anim = id_Roll
    return
  }
  let next = s16(d0 - d4)
  if ((d0 & 0xffff) < (d4 & 0xffff)) next = -0x80
  p.inertia = next
}

function sonicRollRight(p: PlayerState, d4: number) {
  const d0 = s16(p.inertia)
  if (d0 >= 0) {
    p.status &= ~XFLIP
    p.anim = id_Roll
    return
  }
  let next = s16(d0 + d4)
  if ((d0 & 0xffff) + (d4 & 0xffff) > 0xffff) next = 0x80
  p.inertia = next
}

function sonicAngledRollSpeed(p: PlayerState) {
  const { x: cosine, y: sine } = calcSine(p.angle)
  let d0 = s16(mulsw(p.inertia, sine) >> 8)
  p.velY = d0
  let d1 = s16(mulsw(p.inertia, cosine) >> 8)
  if (d1 > 0x1000) d1 = 0x1000
  if (d1 < -0x1000) d1 = -0x1000
  p.velX = d1
  sonicWallSpeedAdjust(p)
}

// --- Sonic_AnglePos -------------------------------------------------------
function sonicAnglePos(p: PlayerState) {
  p.angleRightBuffer = 3
  p.angleLeftBuffer = 3
  let d0 = (p.angle + 0x20) & 0xff
  let angle: number
  if ((d0 & 0x80) === 0) {
    angle = p.angle & 0xff
    if ((angle & 0x80) !== 0) angle = (angle + 1) & 0xff
    angle = (angle + 0x1f) & 0xff
  } else {
    angle = p.angle & 0xff
    if ((angle & 0x80) === 0) angle = (angle - 1) & 0xff
    angle = (angle + 0x20) & 0xff
  }
  const quadrant = angle & 0xc0
  if (quadrant === 0x40) walkVertL(p)
  else if (quadrant === 0x80) walkCeiling(p)
  else if (quadrant === 0xc0) walkVertR(p)
  else walkFloor(p)
}

function walkFloor(p: PlayerState) {
  // Sonic_FindFloor already returns the smaller side distance and its angle
  // (Sonic_FindSmaller), which is exactly what Sonic_Angle hands back.
  const probe = sonicFindFloor({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  p.angleRightBuffer = probe.angle
  p.angleLeftBuffer = probe.angle
  const d1 = probe.d1
  if (d1 === 0) return
  if (d1 > 0) {
    if (d1 <= 0xe) p.y = setHi(p.y, hi(p.y) + d1)
    else inAir(p)
    return
  }
  if (d1 >= -0xe) p.y = setHi(p.y, hi(p.y) + d1)
}

function walkVertR(p: PlayerState) {
  const probe = sonicFindWallRight({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  p.angleRightBuffer = probe.angle
  p.angleLeftBuffer = probe.angle
  const d1 = probe.d1
  if (d1 === 0) return
  if (d1 > 0) {
    if (d1 <= 0xe) p.x = setHi(p.x, hi(p.x) + d1)
    else inAir(p)
    return
  }
  if (d1 >= -0xe) p.x = setHi(p.x, hi(p.x) + d1)
}

function walkVertL(p: PlayerState) {
  const probe = sonicFindWallLeft({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  p.angleRightBuffer = probe.angle
  p.angleLeftBuffer = probe.angle
  const d1 = probe.d1
  if (d1 === 0) return
  if (d1 > 0) {
    if (d1 <= 0xe) p.x = setHi(p.x, hi(p.x) - d1)
    else inAir(p)
    return
  }
  if (d1 >= -0xe) p.x = setHi(p.x, hi(p.x) - d1)
}

function walkCeiling(p: PlayerState) {
  const probe = sonicFindCeiling({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  p.angleRightBuffer = probe.angle
  p.angleLeftBuffer = probe.angle
  const d1 = probe.d1
  if (d1 === 0) return
  if (d1 > 0) {
    if (d1 <= 0xe) p.y = setHi(p.y, hi(p.y) - d1)
    else inAir(p)
    return
  }
  if (d1 >= -0xe) p.y = setHi(p.y, hi(p.y) - d1)
}

function inAir(p: PlayerState) {
  if (p.stickToConvex) return
  p.status |= IN_AIR
  p.status &= ~PUSHING
  p.prevAni = id_Run
}

// --- Sonic_Floor ----------------------------------------------------------
function sonicFloor(p: PlayerState) {
  const d0 = ((calcAngle(p.velX, p.velY) - 0x20) & 0xc0) & 0xff
  if (d0 === 0x40) floorLeft(p)
  else if (d0 === 0x80) floorUp(p)
  else if (d0 === 0xc0) floorRight(p)
  else floorDown(p)
}

function floorDown(p: PlayerState) {
  let probe = sonicFindWallLeftQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) - probe.d1)
    p.velX = 0
  }
  probe = sonicFindWallRightQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) + probe.d1)
    p.velX = 0
  }
  const floor = sonicFindFloor({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (floor.d1 >= 0) return
  const d2 = s8(-((p.velY & 0xff) + 8))
  if (floor.d1 >= d2) {
    land(p, floor.d1, floor.angle)
    return
  }
  if (s8(floor.d0 ?? floor.d1) < d2) return
  land(p, floor.d1, floor.angle)
}

function floorLeft(p: PlayerState) {
  let probe = sonicFindWallLeftQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) - probe.d1)
    p.velX = 0
    p.inertia = p.velY
    return
  }
  const ceiling = sonicFindCeiling({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (ceiling.d1 < 0) {
    p.y = setHi(p.y, hi(p.y) - ceiling.d1)
    if (p.velY < 0) p.velY = 0
    return
  }
  if (p.velY < 0) return
  const floor = sonicFindFloor({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (floor.d1 >= 0) return
  land(p, floor.d1, floor.angle)
  p.velY = 0
  p.inertia = p.velX
}

function floorUp(p: PlayerState) {
  let probe = sonicFindWallLeftQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) - probe.d1)
    p.velX = 0
  }
  probe = sonicFindWallRightQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) + probe.d1)
    p.velX = 0
  }
  const ceiling = sonicFindCeiling({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (ceiling.d1 >= 0) return
  p.y = setHi(p.y, hi(p.y) - ceiling.d1)
  const d0 = (ceiling.angle + 0x20) & 0xff
  if ((d0 & 0x40) !== 0) {
    p.angle = ceiling.angle
    sonicResetOnFloor(p)
    p.inertia = p.velY
    if ((ceiling.angle & 0x80) !== 0) p.inertia = s16(-p.inertia)
    return
  }
  p.velY = 0
}

function floorRight(p: PlayerState) {
  let probe = sonicFindWallRightQuick(hi(p.x), hi(p.y))
  if (probe.d1 < 0) {
    p.x = setHi(p.x, hi(p.x) + probe.d1)
    p.velX = 0
    p.inertia = p.velY
    return
  }
  const ceiling = sonicFindCeiling({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (ceiling.d1 < 0) {
    p.y = setHi(p.y, hi(p.y) - ceiling.d1)
    if (p.velY < 0) p.velY = 0
    return
  }
  if (p.velY < 0) return
  const floor = sonicFindFloor({ x: hi(p.x), y: hi(p.y), width: p.width, height: p.height })
  if (floor.d1 >= 0) return
  land(p, floor.d1, floor.angle)
  p.velY = 0
  p.inertia = p.velX
}

/** .landed: attach to the floor, reset the state and choose the landing speed. */
function land(p: PlayerState, distance: number, angle: number) {
  p.y = setHi(p.y, hi(p.y) + distance)
  p.angle = angle & 0xff
  sonicResetOnFloor(p)
  p.anim = id_Walk
  const d0 = ((angle + 0x20) & 0x40) & 0xff
  if (d0 !== 0) {
    // steep slope
    p.velX = 0
    if (p.velY > 0xfc0) p.velY = 0xfc0
    p.inertia = p.velY
    if ((angle & 0x80) !== 0) p.inertia = s16(-p.inertia)
    return
  }
  const shallow = (((angle + 0x10) & 0x20) & 0xff) !== 0
  if (shallow) {
    p.velY = asr(p.velY, 1)
    p.inertia = p.velY
    if ((angle & 0x80) !== 0) p.inertia = s16(-p.inertia)
    return
  }
  p.velY = 0
  p.inertia = p.velX
}

function sonicResetOnFloor(p: PlayerState) {
  p.status &= ~PUSHING
  p.status &= ~IN_AIR
  p.status &= ~ROLLJUMPING
  if ((p.status & ROLLING) !== 0) {
    p.status &= ~ROLLING
    p.height = sonicHeight
    p.width = sonicWidth
    p.anim = id_Walk
    p.y = (p.y - ((sonicHeight - sonicRollHeight) << 16)) | 0
  }
  p.jumping = false
}
