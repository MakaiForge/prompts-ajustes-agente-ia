// The Sonic 1 world: level, player, ring groups and camera, stepped at a fixed
// 60 Hz so the simulation is deterministic and testable. Ported from the object
// loader (ObjPosLoad), the ring object (25, 37 Rings.asm), Sonic's item
// reaction (Sonic ReactToItem.asm) and the camera (ScrollHoriz & ScrollVertical).
import { level, placedObjects, spawn } from "./level"
import { updatePlayer, type Input, type PlayerState } from "./player"
import { createState, pixelX, pixelY } from "./physics"
import { createCamera, moveScreenHoriz, scrollVertical, type CameraState } from "./camera"
import { loadTables } from "./tables"
import { animateSonic } from "./animate"
import * as assets from "./data/assets"
import { bytes, word } from "./bin"

/** Splits the animation blob at animIndex into one script per animation id. */
const animationScripts: Uint8Array[] = (() => {
  const data = bytes(assets.sonicAnim)
  const index = bytes(assets.sonicAnimIndex)
  const scripts: Uint8Array[] = []
  for (let id = 0; id * 2 + 1 < index.length; id++) {
    const start = word(index, id)
    const end = id * 2 + 3 < index.length ? word(index, id + 1) : data.length
    scripts.push(data.subarray(start, end))
  }
  return scripts
})()

/**
 * One ring group, mirroring the ring object's respawn byte (v_objstate):
 * bit 7 = the whole group was removed, bits 0-6 = one "collected" flag per ring.
 */
export type RingGroup = {
  x: number
  y: number
  /** Subtype $ON: O = orientation (Ring_PosData), N = ring count - 1. */
  subtype: number
  state: number
}

export type Ring = { x: number; y: number; collected: boolean }

export type World = {
  player: PlayerState
  camera: CameraState
  groups: RingGroup[]
  /** Rings currently spawned, recomputed from the groups each step. */
  rings: Ring[]
  frame: number
}

/** Ring_PosData: X and Y spacing per orientation nybble. */
const ringPosData: [number, number][] = [
  [0x10, 0], [0x18, 0], [0x20, 0],
  [0, 0x10], [0, 0x18], [0, 0x20],
  [0x10, 0x10], [0x18, 0x18], [0x20, 0x20],
  [-0x10, 0x10], [-0x18, 0x18], [-0x20, 0x20],
  [0x10, 8], [0x18, 0x10],
  [-0x10, 8], [-0x18, 0x10],
]

/** How many rings a group actually spawns (an 8-ring group is cut to 7). */
function ringsInGroup(subtype: number): number {
  let count = subtype & 7
  if (count === 7) count = 6
  return count + 1
}

export const levelWidth = level.width * 256
export const levelHeight = level.height * 256

export function createWorld(): World {
  loadTables()
  const groups: RingGroup[] = placedObjects
    .filter((object) => object.id === 0x25)
    .map((object) => ({ x: object.x, y: object.y, subtype: object.subtype, state: 0 }))
  const camera = createCamera(0, 0, { left: 0, right: 0x24bf, top: 0, bottom: 0x300 })
  const player = createState(spawn.x, spawn.y)
  player.levelLeft = 0
  player.levelRight = 0x24bf
  player.levelBottom = 0x300
  // Initial camera: clamp(Sonic - half screen) to the level (LevelSizeLoad).
  camera.x = Math.max(camera.left, Math.min(camera.right, pixelX(player) - 160))
  camera.y = Math.max(camera.top, Math.min(camera.bottom, pixelY(player) - 96))
  return { player, camera, groups, rings: [], frame: 0 }
}

/** Expands a ring group into individual rings, keeping the collected flags. */
export function expandGroup(group: RingGroup): Ring[] {
  const rings: Ring[] = []
  const orientation = (group.subtype >> 4) & 0xf
  const [dx, dy] = ringPosData[orientation] ?? [0, 0]
  const count = ringsInGroup(group.subtype)
  for (let index = 0; index < count; index++) {
    rings.push({
      x: group.x + dx * index,
      y: group.y + dy * index,
      collected: ((group.state >> index) & 1) !== 0,
    })
  }
  return rings
}

/**
 * Sonic's item-collision box (ReactToItem): left = x-8, top = y-(height-3),
 * 16 wide, 2*height tall. The ring's box is 12x12 centred on its position.
 */
function overlapsRing(p: PlayerState, ring: Ring): boolean {
  const x = pixelX(p)
  const y = pixelY(p)
  const left = x - 8
  const top = y - (p.height - 3)
  const right = left + 16
  const bottom = top + 2 * p.height
  return ring.x + 6 > left && ring.x - 6 < right && ring.y + 6 > top && ring.y - 6 < bottom
}

export function step(world: World, input: Input) {
  updatePlayer(world.player, input)
  animateSonic(world.player, animationScripts)

  world.rings = []
  for (const group of world.groups) {
    const rings = expandGroup(group)
    for (let index = 0; index < rings.length; index++) {
      const ring = rings[index]!
      if (ring.collected) continue
      world.rings.push(ring)
      if (overlapsRing(world.player, ring)) {
        ring.collected = true
        group.state |= 1 << index
      }
    }
  }

  if (world.player.dead) return

  moveScreenHoriz(world.camera, pixelX(world.player))
  scrollVertical(
    world.camera,
    pixelY(world.player),
    (world.player.status & 4) !== 0,
    (world.player.status & 2) !== 0,
    world.player.inertia,
  )
  world.frame += 1
}

/** Number of rings collected across all groups (for the HUD). */
export function collectedRings(world: World): number {
  let total = 0
  for (const group of world.groups) {
    for (let index = 0; index < ringsInGroup(group.subtype); index++) {
      if (((group.state >> index) & 1) !== 0) total++
    }
  }
  return total
}
