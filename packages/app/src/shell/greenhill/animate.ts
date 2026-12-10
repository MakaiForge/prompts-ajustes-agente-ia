// Sonic's animation engine, ported from Sonic_Animate in _incObj/01 Sonic.asm,
// with the scripts from _anim/Sonic.asm (Sonic 1 REV00, FixBugs=0).
//
// A script is a byte sequence: the first byte is the frame interval (or $FF for
// the special walk/run/roll/push speed-driven animations), followed by frame
// ids. Control bytes end the list: $FF restarts, $FE jumps back n bytes, $FD
// switches to another animation, $FB resets.
import { s16 } from "./z80"

export const afEnd = 0xff
export const afBack = 0xfe
export const afChange = 0xfd
export const afReset = 0xfb

/** Render flip flags, as obRender holds them. */
export const spriteXflip = 0x01
export const spriteYflip = 0x02
export const statusXflip = 0x01
export const statusPushing = 0x20

/** The part of Sonic's object state the animator reads and writes. */
export type AnimateState = {
  anim: number
  prevAni: number
  aniFrame: number
  timeFrame: number
  frame: number
  angle: number
  status: number
  inertia: number
  renderFlags: number
}

/** One animation script: the raw bytes from _anim/Sonic.asm. */
export type AnimationScripts = Uint8Array[]

/**
 * Reads one script's raw bytes at an offset, honouring the frame-id encoding
 * used by Sonic 1 (frames are plain bytes, control codes are >= $FB).
 */
function scriptByte(script: Uint8Array, index: number): number {
  return script[index & 0xff] ?? afEnd
}

/**
 * Runs one frame of Sonic_Animate. scripts is indexed by animation id; each
 * script starts at the frame-interval byte.
 */
export function animateSonic(p: AnimateState, scripts: AnimationScripts) {
  const id = p.anim & 0xff
  if (id !== (p.prevAni & 0xff)) {
    p.prevAni = id
    p.aniFrame = 0
    p.timeFrame = 0
  }
  const script = scripts[id]
  if (!script || script.length === 0) return

  let d0 = script[0]!
  if ((d0 & 0x80) !== 0) {
    walkRunRoll(p, scripts, d0)
    return
  }

  // Normal animation: sync the X-flip flag into the render flags.
  const flip = p.status & statusXflip
  p.renderFlags = (p.renderFlags & ~(spriteXflip | spriteYflip)) | flip

  // subq.b #1 / bpl .delay: while the countdown is still positive (0..$7F), wait.
  p.timeFrame = (p.timeFrame - 1) & 0xff
  if (p.timeFrame < 0x80) return
  p.timeFrame = d0
  loadFrame(p, script)
}

/** .loadframe: read the frame at aniFrame, handling the control codes. */
function loadFrame(p: AnimateState, script: Uint8Array) {
  const d1 = p.aniFrame & 0xff
  const d0 = scriptByte(script, 1 + d1)
  if ((d0 & 0x80) === 0) {
    p.frame = d0
    p.aniFrame = (p.aniFrame + 1) & 0xff
    return
  }
  // .end_FF
  if (((d0 + 1) & 0xff) === 0) {
    p.aniFrame = 0
    p.frame = scriptByte(script, 1)
    p.aniFrame = 1
    return
  }
  // .end_FE
  if (((d0 + 1) & 0xff) === 1) {
    const back = scriptByte(script, 2 + d1)
    p.aniFrame = (p.aniFrame - back) & 0xff
    const index = (d1 - back) & 0xff
    p.frame = scriptByte(script, 1 + index)
    p.aniFrame = (p.aniFrame + 1) & 0xff
    return
  }
  // .end_FD
  if (((d0 + 1) & 0xff) === 2) {
    p.anim = scriptByte(script, 2 + d1)
  }
}

/** .walkrunroll: speed-driven walk/run, roll and push animations. */
function walkRunRoll(p: AnimateState, scripts: AnimationScripts, interval: number) {
  p.timeFrame = (p.timeFrame - 1) & 0xff
  if (p.timeFrame < 0x80) return
  // interval is $FF (walk/run) or $FD (roll) or $FE (push)?  The ROM compares
  // the byte +1: $FF -> walk/run, $FD -> roll, else push.
  if (((interval + 1) & 0xff) === 0) {
    walkRun(p, scripts)
    return
  }
  if (((interval + 1) & 0xff) === 2) {
    roll(p, scripts)
    return
  }
  push(p, scripts)
}

function walkRun(p: AnimateState, scripts: AnimationScripts) {
  let d0 = p.angle & 0xff
  const d2status = p.status & statusXflip
  if (d2status !== 0) {
    // flipped: leave angle as-is
  } else {
    d0 = (~d0) & 0xff
  }
  let d1 = 0
  d0 = (d0 + 0x10) & 0xff
  if ((d0 & 0x80) !== 0) d1 = spriteXflip | spriteYflip
  p.renderFlags &= ~(spriteXflip | spriteYflip)
  const d2 = (d2status ^ d1) & 0xff
  p.renderFlags = (p.renderFlags | d2) & 0xff

  if ((p.status & statusPushing) !== 0) {
    push(p, scripts)
    return
  }
  d0 = (d0 >> 4) & 6
  let speed = s16(p.inertia)
  if (speed < 0) speed = s16(-speed)
  // Walking uses a different script than running; both index by the octant.
  const running = speed >= 0x600
  let frameIndex = d0
  if (!running) {
    const d1b = (d0 >> 1) & 0xff
    frameIndex = (d0 + d1b) & 0xff
  }
  frameIndex = (frameIndex + frameIndex) & 0xff

  const negSpeed = s16(-speed)
  let intervalCalc = s16(negSpeed + 0x800)
  if (intervalCalc < 0) intervalCalc = 0
  p.timeFrame = (intervalCalc >> 8) & 0xff

  const script = scripts[running ? 1 : 0]
  const savedFrame = p.aniFrame
  loadFrame(p, script)
  p.frame = (p.frame + frameIndex) & 0xff
  if (savedFrame === p.aniFrame) return
}

function roll(p: AnimateState, scripts: AnimationScripts) {
  let speed = s16(p.inertia)
  if (speed < 0) speed = s16(-speed)
  const fast = speed >= 0x600
  const negSpeed = s16(-speed)
  let intervalCalc = s16(negSpeed + 0x400)
  if (intervalCalc < 0) intervalCalc = 0
  p.timeFrame = (intervalCalc >> 8) & 0xff

  const flip = p.status & statusXflip
  p.renderFlags = (p.renderFlags & ~(spriteXflip | spriteYflip)) | flip
  loadFrame(p, scripts[fast ? 3 : 2])
}

function push(p: AnimateState, scripts: AnimationScripts) {
  let speed = s16(p.inertia)
  if (speed >= 0) speed = s16(-speed)
  let intervalCalc = s16(speed + 0x800)
  if (intervalCalc < 0) intervalCalc = 0
  p.timeFrame = (intervalCalc >> 6) & 0xff

  const flip = p.status & statusXflip
  p.renderFlags = (p.renderFlags & ~(spriteXflip | spriteYflip)) | flip
  loadFrame(p, scripts[4])
}
