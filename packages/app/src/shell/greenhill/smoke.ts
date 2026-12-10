// A quick manual simulation of the world, run with: bun smoke.ts
import { createWorld, step } from "./world"
import { pixelX, pixelY } from "./physics"

const noInput = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false }
const world = createWorld()
console.log("start", pixelX(world.player), pixelY(world.player), "rings", world.rings.length)
// Fall for 60 frames with no input.
for (let i = 0; i < 60; i++) step(world, noInput)
console.log("after fall", pixelX(world.player), pixelY(world.player), "status", world.player.status, "angle", world.player.angle)
// Walk right for 120 frames.
for (let i = 0; i < 120; i++) step(world, { ...noInput, right: true })
console.log("after walk", pixelX(world.player), pixelY(world.player), "speed", world.player.inertia, "anim", world.player.anim)
