import { writeFileSync } from "node:fs"
import { createWorld, step } from "./world"
import { createFramebuffer, render } from "./render"
import { encodePng } from "./png"

const noInput = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false }
const world = createWorld()
for (let i = 0; i < 90; i++) step(world, noInput)

const width = 320
const height = 500
const fb = createFramebuffer(width, height)
render(world, fb)

let opaque = 0
for (let i = 3; i < fb.rgba.length; i += 4) if (fb.rgba[i] !== 0) opaque++
console.log(
  "camera",
  world.camera.x,
  world.camera.y,
  "player",
  world.player.x >> 16,
  world.player.y >> 16,
  "frame",
  world.player.frame,
  "opaque px",
  opaque,
)

writeFileSync("/tmp/makai/sonic-render.png", encodePng(fb.rgba, width, height))
console.log("wrote /tmp/makai/sonic-render.png")
