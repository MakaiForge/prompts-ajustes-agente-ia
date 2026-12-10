// Sonic's collision probes, ported from the s1disasm sources:
//   _incObj/sub FindNearestTile & FindFloor & FindWall.asm  (FindNearestTile, FindFloor, FindWall)
//   _incObj/Sonic Collision.asm                             (Sonic_FindFloor, FindWallLeft/Right, FindCeiling, Quick variants)
//
// All coordinates are pixel positions in the level (Sonic is a point at his
// centre; his hitbox is applied by the callers). Distances are signed words:
// negative means the probe is inside the surface, and the amount is how far.
// Angles are bytes, 0-255, where bit 0 set means "snap to a multiple of 90".
import { s8, s16 } from "./z80"
import { angleAt, chunks, collisionArray, collisionArrayRotated, collisionIndexData, level } from "./level"

export const sonicWidth = 18 / 2
export const sonicHeight = 38 / 2
export const sonicRollWidth = 14 / 2
export const sonicRollHeight = 28 / 2
export const sonicQuickSize = 20 / 2

/** Angle transforms of the ROM, which work on bytes. */
const negAngle = (angle: number) => (0x100 - (angle & 0xff)) & 0xff
const yflipAngle = (angle: number) => (((0x100 - ((0x40 + angle) & 0xff)) & 0xff) - 0x40) & 0xff

/** Result of a probe: the registers the 68000 routines leave behind. */
export type Probe = {
  /** Distance to the surface (negative = inside it). */
  d1: number
  /** For two-sided probes: the larger of the two distances (the ROM's d0). */
  d0?: number
  /** Surface angle, 0-255 (bit 0 set means "snap to 90 degrees"). */
  angle: number
  /** The 16x16 block word the probe ended on. */
  block: number
}

/**
 * Word index of the 16x16 mapping entry at a position, mirroring
 * FindNearestTile: the layout byte holds the chunk number and the position
 * inside the chunk selects the entry.
 */
function nearestTile(x: number, y: number): number {
  const wx = x & 0xffff
  const wy = y & 0xffff
  const col = (wx >> 8) & 0x7f
  const row = (wy >> 8) & 7
  const chunk = level.chunks[row * level.stride + col] ?? 0
  if (chunk === 0) return 0
  let base: number
  if (chunk >= 0x80) {
    // "Behind a loop": the game offsets the chunk number by one (and remaps $28).
    let id = (chunk & 0x7f) + 1
    if (id === 0x29) id = 0x51
    base = id - 1
  } else {
    base = chunk - 1
  }
  return base * 256 + ((wy >> 4) & 15) * 16 + ((wx >> 4) & 15)
}

/** The 16x16 block word at a position (big-endian, as the 68000 reads it). */
export function blockWord(x: number, y: number): number {
  const index = nearestTile(x, y)
  return ((chunks[index * 2]! << 8) | chunks[index * 2 + 1]!) & 0xffff
}

function blockAtAddress(index: number): number {
  return ((chunks[index * 2]! << 8) | chunks[index * 2 + 1]!) & 0xffff
}

type Args = { x: number; y: number; solidBit: number; eor: number; step: number }

/**
 * FindFloor: probes the 16x16 block under (x, y). solidBit is $D (top solid)
 * or $E (any solid side), eor is the x/y-flip xor mask ($1000 for ceilings) and
 * step is $10 for normal objects or -$10 for inverted ones.
 */
function probeFloor({ x, y, solidBit, eor, step }: Args): Probe {
  const d3 = s16(x)
  const d2 = s16(y)
  const result = findFloorAt(d3, d2, solidBit, eor, step)
  if (!result.blank) return { d1: result.d1, angle: result.angle, block: result.block }
  const next = findFloorAt(d3, s16(d2 + step), solidBit, eor, step)
  return { d1: s16(next.d1 + 0x10), angle: next.angle, block: next.block }
}

function findFloorAt(d3: number, d2: number, solidBit: number, eor: number, step: number) {
  const block = blockAtAddress(nearestTile(d3, d2))
  const id = block & 0x7ff
  if (id === 0 || (block & (1 << solidBit)) === 0) {
    return { ...findFloor2(d3, d2, solidBit, eor), blank: true }
  }
  let heightmap = collisionIndexData[id] ?? 0
  if (heightmap === 0) return { ...findFloor2(d3, d2, solidBit, eor), blank: true }
  let angle = angleAt(heightmap)
  heightmap *= 0x10
  let d1 = d3
  if ((block & 0x800) !== 0) {
    d1 = s16(~d1)
    angle = negAngle(angle)
  }
  if ((block & 0x1000) !== 0) angle = yflipAngle(angle)
  d1 = s16((d1 & 0xf) + heightmap)
  let height = s8(collisionArray[d1] ?? 0)
  const flipped = block ^ eor
  if ((flipped & 0x1000) !== 0) height = s16(-height)
  if (height === 0) return { ...findFloor2(d3, d2, solidBit, eor), blank: true }
  // .negfloor and .maxfloor: sub.w a3,d2; FindFloor2; add.w a3,d2; subi.w #$10,d1
  if (height < 0) {
    d1 = s16((d2 & 0xf) + height)
    if (d1 >= 0) return { ...findFloor2(d3, d2, solidBit, eor), blank: true }
    const above = findFloor2(d3, s16(d2 - step), solidBit, eor)
    return { d1: s16(above.d1 - 0x10), angle: above.angle, block: above.block, blank: false }
  }
  if (height === 0x10) {
    const above = findFloor2(d3, s16(d2 - step), solidBit, eor)
    return { d1: s16(above.d1 - 0x10), angle: above.angle, block: above.block, blank: false }
  }
  d1 = s16((d2 & 0xf) + height)
  return { d1: s16(0xf - d1), angle, block, blank: false }
}

/** FindFloor2: the same lookup on the neighbouring block. */
function findFloor2(d3: number, d2: number, solidBit: number, eor: number) {
  const block = blockAtAddress(nearestTile(d3, d2))
  const blank = { d1: s16(0xf - (d2 & 0xf)), angle: 0, block }
  const id = block & 0x7ff
  if (id === 0 || (block & (1 << solidBit)) === 0) return blank
  let heightmap = collisionIndexData[id] ?? 0
  if (heightmap === 0) return blank
  let angle = angleAt(heightmap)
  heightmap *= 0x10
  let d1 = d3
  if ((block & 0x800) !== 0) {
    d1 = s16(~d1)
    angle = negAngle(angle)
  }
  if ((block & 0x1000) !== 0) angle = yflipAngle(angle)
  d1 = s16((d1 & 0xf) + heightmap)
  let height = s8(collisionArray[d1] ?? 0)
  const flipped = block ^ eor
  if ((flipped & 0x1000) !== 0) height = s16(-height)
  if (height === 0) return blank
  if (height < 0) {
    d1 = s16((d2 & 0xf) + height)
    if (d1 >= 0) return blank
    return { d1: s16(~d1), angle, block }
  }
  d1 = s16((d2 & 0xf) + height)
  return { d1: s16(0xf - d1), angle, block }
}

/** FindWall: probes for a wall at (x, y); y is the coordinate inside the heightmap. */
function findWall({ x, y, solidBit, eor, step }: Args): Probe {
  const d2 = s16(y)
  const d3 = s16(x)
  const result = findWallAt(d3, d2, solidBit, eor, step)
  if (!result.blank) return { d1: result.d1, angle: result.angle, block: result.block }
  const next = findWallAt(s16(d3 + step), d2, solidBit, eor, step)
  return { d1: s16(next.d1 + 0x10), angle: next.angle, block: next.block }
}

function findWallAt(d3: number, d2: number, solidBit: number, eor: number, step: number) {
  const block = blockAtAddress(nearestTile(d3, d2))
  const id = block & 0x7ff
  if (id === 0 || (block & (1 << solidBit)) === 0) return { ...findWall2(d3, d2, solidBit, eor), blank: true }
  let heightmap = collisionIndexData[id] ?? 0
  if (heightmap === 0) return { ...findWall2(d3, d2, solidBit, eor), blank: true }
  let angle = angleAt(heightmap)
  heightmap *= 0x10
  let d1 = d2
  if ((block & 0x1000) !== 0) {
    d1 = s16(~d1)
    angle = yflipAngle(angle)
  }
  if ((block & 0x800) !== 0) angle = negAngle(angle)
  d1 = s16((d1 & 0xf) + heightmap)
  let height = s8(collisionArrayRotated[d1] ?? 0)
  const flipped = block ^ eor
  if ((flipped & 0x800) !== 0) height = s16(-height)
  if (height === 0) return { ...findWall2(d3, d2, solidBit, eor), blank: true }
  if (height > 0 && height !== 0x10) {
    d1 = s16((d3 & 0xf) + height)
    return { d1: s16(0xf - d1), angle, block, blank: false }
  }
  if (height < 0) {
    const inside = s16((d3 & 0xf) + height)
    if (inside >= 0) return { ...findWall2(d3, d2, solidBit, eor), blank: true }
  }
  // Max height (or a negative height that reaches past the block): try the next block.
  const next = findWall2(s16(d3 - step), d2, solidBit, eor)
  return { d1: s16(next.d1 - 0x10), angle: next.angle, block: next.block, blank: false }
}

function findWall2(d3: number, d2: number, solidBit: number, eor: number) {
  const block = blockAtAddress(nearestTile(d3, d2))
  const blank = { d1: s16(0xf - (d3 & 0xf)), angle: 0, block }
  const id = block & 0x7ff
  if (id === 0 || (block & (1 << solidBit)) === 0) return blank
  let heightmap = collisionIndexData[id] ?? 0
  if (heightmap === 0) return blank
  let angle = angleAt(heightmap)
  heightmap *= 0x10
  let d1 = d2
  if ((block & 0x1000) !== 0) {
    d1 = s16(~d1)
    angle = yflipAngle(angle)
  }
  if ((block & 0x800) !== 0) angle = negAngle(angle)
  d1 = s16((d1 & 0xf) + heightmap)
  let height = s8(collisionArrayRotated[d1] ?? 0)
  const flipped = block ^ eor
  if ((flipped & 0x800) !== 0) height = s16(-height)
  if (height === 0) return blank
  if (height < 0) {
    d1 = s16((d3 & 0xf) + height)
    if (d1 >= 0) return blank
    return { d1: s16(~d1), angle, block }
  }
  d1 = s16((d3 & 0xf) + height)
  return { d1: s16(0xf - d1), angle, block }
}

/** The smaller of two probe distances; the angle follows the winner (bit 0 snaps it). */
function smaller(d0: number, d1: number, angle0: number, angle1: number, snap: number) {
  if (d1 > d0) {
    const angle = angle0
    return { d1: d0, angle: (angle & 1) !== 0 ? snap : angle }
  }
  const angle = angle1
  return { d1, angle: (angle & 1) !== 0 ? snap : angle }
}

/** Floor under a point, as player movement and the world debug helpers expect it. */
export function findFloor(x: number, y: number): { distance: number; angle: number } {
  const probe = probeFloor({ x, y, solidBit: 0xd, eor: 0, step: 0x10 })
  return { distance: probe.d1, angle: probe.angle }
}

export type Box = { x: number; y: number; width: number; height: number }

/** Sonic_FindFloor: probes the bottom edge at both sides of the hitbox. */
export function sonicFindFloor(box: Box): Probe {
  const right = probeFloor({ x: box.x + box.width, y: box.y + box.height, solidBit: 0xd, eor: 0, step: 0x10 })
  const left = probeFloor({ x: box.x - box.width, y: box.y + box.height, solidBit: 0xd, eor: 0, step: 0x10 })
  const pick = smaller(right.d1, left.d1, right.angle, left.angle, 0)
  return { d1: pick.d1, d0: Math.max(right.d1, left.d1), angle: pick.angle, block: left.block }
}

/** Sonic_FindWallRight: probes the right edge at both sides of the hitbox. */
export function sonicFindWallRight(box: Box): Probe {
  const upper = findWall({ x: box.x + box.height, y: box.y - box.width, solidBit: 0xe, eor: 0, step: 0x10 })
  const lower = findWall({ x: box.x + box.height, y: box.y + box.width, solidBit: 0xe, eor: 0, step: 0x10 })
  const pick = smaller(upper.d1, lower.d1, upper.angle, lower.angle, 0xc0)
  return { d1: pick.d1, d0: Math.max(upper.d1, lower.d1), angle: pick.angle, block: lower.block }
}

/** Sonic_FindWallLeft: probes the left edge at both sides of the hitbox. */
export function sonicFindWallLeft(box: Box): Probe {
  const upper = findWall({
    x: (box.x - box.height) ^ 0xf,
    y: box.y - box.width,
    solidBit: 0xe,
    eor: 0x800,
    step: -0x10,
  })
  const lower = findWall({
    x: (box.x - box.height) ^ 0xf,
    y: box.y + box.width,
    solidBit: 0xe,
    eor: 0x800,
    step: -0x10,
  })
  const pick = smaller(upper.d1, lower.d1, upper.angle, lower.angle, 0x40)
  return { d1: pick.d1, d0: Math.max(upper.d1, lower.d1), angle: pick.angle, block: lower.block }
}

/** Sonic_FindCeiling: probes the top edge at both sides of the hitbox. */
export function sonicFindCeiling(box: Box): Probe {
  const right = probeFloor({
    x: box.x + box.width,
    y: (box.y - box.height) ^ 0xf,
    solidBit: 0xe,
    eor: 0x1000,
    step: -0x10,
  })
  const left = probeFloor({
    x: box.x - box.width,
    y: (box.y - box.height) ^ 0xf,
    solidBit: 0xe,
    eor: 0x1000,
    step: -0x10,
  })
  const pick = smaller(right.d1, left.d1, right.angle, left.angle, 0x80)
  return { d1: pick.d1, d0: Math.max(right.d1, left.d1), angle: pick.angle, block: left.block }
}

/** Sonic_FindFloor_Quick: probes just below Sonic, no hitbox width. */
export function sonicFindFloorQuick(x: number, y: number): Probe {
  const result = probeFloor({ x, y: y + sonicQuickSize, solidBit: 0xe, eor: 0, step: 0x10 })
  return { ...result, angle: (result.angle & 1) !== 0 ? 0 : result.angle }
}

/** Sonic_FindWallRight_Quick: probes just to the right of Sonic. */
export function sonicFindWallRightQuick(x: number, y: number): Probe {
  const result = findWall({ x: x + sonicQuickSize, y, solidBit: 0xe, eor: 0, step: 0x10 })
  return { ...result, angle: (result.angle & 1) !== 0 ? 0xc0 : result.angle }
}

/** Sonic_FindWallLeft_Quick: probes just to the left of Sonic. */
export function sonicFindWallLeftQuick(x: number, y: number): Probe {
  const result = findWall({ x: (x - sonicQuickSize) ^ 0xf, y, solidBit: 0xe, eor: 0x800, step: -0x10 })
  return { ...result, angle: (result.angle & 1) !== 0 ? 0x40 : result.angle }
}

/** Sonic_FindCeiling_Quick: probes just above Sonic, with Y inverted. */
export function sonicFindCeilingQuick(x: number, y: number): Probe {
  const result = probeFloor({ x, y: s16(y - sonicQuickSize) ^ 0xf, solidBit: 0xe, eor: 0x1000, step: -0x10 })
  return { ...result, angle: (result.angle & 1) !== 0 ? 0x80 : result.angle }
}

/** Sonic_CalcHeadroom: distance from Sonic's head to the ceiling in his orientation. */
export function sonicCalcHeadroom(box: Box, angle: number): Probe {
  const snapped = (angle + 0x20) & 0xc0
  if (snapped === 0x40) return sonicFindWallLeft(box)
  if (snapped === 0xc0) return sonicFindWallRight(box)
  return sonicFindCeiling(box)
}
