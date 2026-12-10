import { writeFileSync } from "node:fs"
import { createWorld, step } from "./world"
import { createFramebuffer, drawSonic } from "./render"
import { encodePng } from "./png"

const noInput = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false }
const world = createWorld()
for (let i = 0; i < 5; i++) step(world, noInput)
const w = 48,
  h = 48
const fb = createFramebuffer(w, h)
drawSonic(fb, world.player, 80 - 24, 944 - 20)

const scale = 8
const W = w * scale,
  H = h * scale
const rgba = new Uint8Array(W * H * 4)
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const o = (((y / scale) | 0) * w + ((x / scale) | 0)) * 4
    const on = fb.rgba[o + 3] !== 0
    // checkerboard background to see transparency
    const bg = ((x >> 3) + (y >> 3)) & 1 ? 40 : 60
    const t = (y * W + x) * 4
    if (on) {
      rgba[t] = fb.rgba[o]
      rgba[t + 1] = fb.rgba[o + 1]
      rgba[t + 2] = fb.rgba[o + 2]
      rgba[t + 3] = 255
    } else {
      rgba[t] = bg
      rgba[t + 1] = bg
      rgba[t + 2] = bg + 10
      rgba[t + 3] = 255
    }
  }
writeFileSync("/tmp/makai/sonic-zoom.png", encodePng(rgba, W, H))
console.log("wrote /tmp/makai/sonic-zoom.png")
