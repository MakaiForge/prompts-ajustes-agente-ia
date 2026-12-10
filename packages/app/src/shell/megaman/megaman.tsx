import { createSignal, onCleanup, onMount } from "solid-js"
import { FRAME_H, FRAME_W, SCALE, SPRITE_URL, drawFrame, frameAt, frameBounds, type AnimationState } from "./sprite"
import { playSound, preloadSounds, startCharge, type ChargeHandle } from "./audio"

const GRAVITY = 1700
const JUMP = -620
const ACCEL = 2200
const MAX_SPEED = 260
const FRICTION = 1800
const WALL_SLIDE = 90
const WALL_JUMP_LOCK = 0.18
const BULLET_SPEED = 900
const CHARGE_FULL = 0.9
const DASH_SPEED = 520
const DASH_TIME = 0.22
const DASH_COOLDOWN = 0.4
const AIR_DASH_SPEED = 600
const AIR_DASH_TIME = 0.26
const AIR_DASH_COOLDOWN = 0.5
const RESPAWN_MS = 4000
const MIN_FONT = 10
const BODY_W = FRAME_W * SCALE
const BODY_H = FRAME_H * SCALE

type Bullet = { x: number; y: number; vx: number; charged: boolean; radius: number }
type LooseChar = {
  el: HTMLElement
  origin: { left: string; top: string; transform: string; position: string }
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

const input = { left: false, right: false, jump: false }

/**
 * The Mega Man X mini-game overlay: a transparent fixed canvas over the whole window with the real
 * X spritesheet, walking, jumping, wall sliding on the window edges, a chargeable buster with real
 * sound effects, and text characters that scatter when a shot hits them and drift back afterwards.
 * One requestAnimationFrame loop drives everything.
 */
export function MegaManOverlay(props: { onExit: () => void }) {
  let canvas!: HTMLCanvasElement
  const [charging, setCharging] = createSignal(false)
  const [maxCharge, setMaxCharge] = createSignal(false)

  onMount(() => {
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    preloadSounds()

    let width = window.innerWidth
    let height = window.innerHeight
    canvas.width = width
    canvas.height = height

    const image = new Image()
    image.src = SPRITE_URL

    const ground = () => height - 8
    const player = {
      x: width / 2,
      y: ground() - BODY_H,
      vx: 0,
      vy: 0,
      facing: 1 as 1 | -1,
      onGround: true,
      onWall: null as null | 1 | -1,
      wallLock: 0,
      chargeStart: 0,
      chargeHeld: false,
      shootTimer: 0,
      shootCharged: false,
      animTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      airDashing: false,
      airDashUsed: false,
    }
    // The buster tip is the silhouette's leading edge of the current frame at arm height, so the
    // shot always leaves from the drawn arm, even when the sprite is aligned flush with a wall.
    const muzzle = () => {
      const frame = frameAt(stateFor(), player.animTimer)
      const [minX, maxX] = frameBounds(frame)
      const left = spriteX(frame)
      return {
        x: player.facing === 1 ? left + (maxX + 1) * SCALE : left + minX * SCALE,
        y: player.y + 28 * SCALE,
      }
    }
    // Where to draw the cell: flush against whichever side the real silhouette touches, since
    // the cell has empty margins and aligning by the cell would leave X floating off the wall.
    const spriteX = (frame: number) => {
      const [minX] = frameBounds(frame)
      if (player.onWall === -1) return -minX * SCALE
      if (player.onWall === 1) {
        const [, maxX] = frameBounds(frame)
        return width - (maxX + 1) * SCALE
      }
      return player.x
    }
    let bullets: Bullet[] = []
    const loose = new Map<HTMLElement, LooseChar>()
    let chargeHandle: ChargeHandle | undefined
    let raf = 0
    let last = performance.now()

    const onResize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width
      canvas.height = height
    }

    const blocked = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false
      return !!target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
    }

    const jump = () => {
      // On a wall, jump is a wall jump: up and away from it, like the games. Holding back towards
      // the wall grabs it again once the short lock ends, so repeated jumps scale the wall.
      if (player.onWall) {
        player.vy = JUMP
        player.vx = -player.onWall * MAX_SPEED * 1.4
        player.facing = -player.onWall as 1 | -1
        player.wallLock = WALL_JUMP_LOCK
        player.onWall = null
        player.onGround = false
        playSound("jump", 0.5)
        return
      }
      if (!player.onGround) return
      player.vy = JUMP
      player.onGround = false
      playSound("jump", 0.5)
    }

    const shoot = () => {
      if (!player.chargeHeld) return
      const held = (performance.now() - player.chargeStart) / 1000
      const charged = held >= CHARGE_FULL
      bullets.push({
        x: muzzle().x,
        y: muzzle().y,
        vx: BULLET_SPEED * player.facing,
        charged,
        radius: charged ? 14 : 6,
      })
      player.shootTimer = 0.25
      player.shootCharged = charged
      player.chargeHeld = false
      setCharging(false)
      setMaxCharge(false)
      chargeHandle?.stop()
      chargeHandle = undefined
      playSound(charged ? "shootCharged" : "shoot", 0.5)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        props.onExit()
        return
      }
      if (blocked(event.target)) return
      switch (event.key.toLowerCase()) {
        case "a":
        case "arrowleft":
          input.left = true
          break
        case "d":
        case "arrowright":
          input.right = true
          break
        case "w":
        case " ":
        case "arrowup":
          if (!input.jump && !event.repeat) jump()
          input.jump = true
          break
        case "l":
          if (player.dashCooldown > 0) break
          // Ground dash: a burst along the facing direction on the dash frames.
          if (player.onGround) {
            player.dashTimer = DASH_TIME
            player.dashCooldown = DASH_COOLDOWN
            player.vx = player.facing * DASH_SPEED
            player.onWall = null
            playSound("dash", 0.4)
          } else {
            // Air dash: one per airtime, at a fixed height, with the airdash frames.
            if (player.airDashUsed) break
            player.airDashUsed = true
            player.airDashing = true
            player.dashTimer = AIR_DASH_TIME
            player.dashCooldown = AIR_DASH_COOLDOWN
            player.vy = 0
            player.onWall = null
            playSound("dash", 0.4)
          }
          break
        case "k":
          if (!player.chargeHeld) {
            player.chargeHeld = true
            player.chargeStart = performance.now()
            setCharging(true)
            setMaxCharge(false)
            chargeHandle = startCharge()
          }
          break
      }
      if (["a", "d", "w", "k", "l", " "].includes(event.key.toLowerCase())) event.preventDefault()
    }

    const onKeyUp = (event: KeyboardEvent) => {
      switch (event.key.toLowerCase()) {
        case "a":
        case "arrowleft":
          input.left = false
          break
        case "d":
        case "arrowright":
          input.right = false
          break
        case "w":
        case " ":
        case "arrowup":
          input.jump = false
          break
        case "k":
          shoot()
          break
      }
    }

    /** Characters of visible text inside the viewport, to test against a bullet. */
    const characterAt = (px: number, py: number): HTMLElement | null => {
      const found = document.caretPositionFromPoint?.(px, py) ?? document.caretRangeFromPoint?.(px, py)
      if (!found) return null
      const node = "offsetNode" in found ? found.offsetNode : found.startContainer
      const parent = node instanceof Element ? node : node?.parentElement
      const el = parent?.closest<HTMLElement>("span, a, p, li, code, pre, div, h1, h2, h3, h4, h5, h6")
      if (!el || el.closest(".makai-megaman")) return null
      if (el === document.body || el === document.documentElement) return null
      if (parseFloat(getComputedStyle(el).fontSize || "0") < MIN_FONT) return null
      return el
    }

    const scatter = (el: HTMLElement) => {
      if (loose.has(el)) return
      const rect = el.getBoundingClientRect()
      if (rect.width > 600 || rect.height > 160) return
      const origin = { left: el.style.left, top: el.style.top, transform: el.style.transform, position: el.style.position }
      el.style.position = "relative"
      el.style.transformOrigin = "left top"
      loose.set(el, {
        el,
        origin,
        x: 0,
        y: 0,
        vx: (Math.random() - 0.5) * 900,
        vy: -Math.random() * 600 - 150,
        life: RESPAWN_MS,
      })
    }

    const step = (dt: number) => {
      // Wall cling: touching the left or right edge while holding towards it.
      const atLeft = player.x <= 0
      const atRight = player.x >= width - BODY_W
      const holdingLeft = input.left
      const holdingRight = input.right

      const wasOnWall = player.onWall
      if (player.wallLock > 0) player.wallLock -= dt
      const canGrab = player.wallLock <= 0
      // Letting go, or pressing away from the wall, drops off with a push away from it.
      const holdingWall = player.onWall === -1 ? holdingLeft : holdingRight
      const pushingAway = player.onWall === -1 ? holdingRight : holdingLeft
      if (player.onWall && (!holdingWall || pushingAway)) {
        player.vx = -player.onWall * MAX_SPEED
        player.onWall = null
      } else if (!player.onGround && canGrab && atLeft && holdingLeft) player.onWall = -1
      else if (!player.onGround && canGrab && atRight && holdingRight) player.onWall = 1
      if (!wasOnWall && player.onWall) {
        // Touching a wall also gives the air dash back, like the games.
        player.airDashUsed = false
        playSound("wallGrab", 0.4)
      }

      player.animTimer += dt
      if (player.shootTimer > 0) player.shootTimer -= dt
      if (player.dashCooldown > 0) player.dashCooldown -= dt
      if (player.dashTimer > 0) {
        player.dashTimer -= dt
        if (player.dashTimer <= 0) player.airDashing = false
      }

      if (player.onWall) {
        // Wall slide: pressed to the wall, falling slowly. Upward movement is a wall jump.
        player.vx = 0
        player.vy = WALL_SLIDE
        player.facing = player.onWall
        player.x = player.onWall === -1 ? 0 : width - BODY_W
        player.y += player.vy * dt
        player.y = Math.max(0, Math.min(ground() - BODY_H, player.y))
        if (player.y >= ground() - BODY_H) {
          player.y = ground() - BODY_H
          player.onWall = null
          player.onGround = true
        }
      } else if (player.dashTimer > 0) {
        // A dash holds its speed and direction until it runs out; an air dash keeps its height.
        const speed = player.airDashing ? AIR_DASH_SPEED : DASH_SPEED
        player.vx = player.facing * speed
        if (!player.airDashing) player.vy += GRAVITY * dt
        player.x = Math.max(0, Math.min(width - BODY_W, player.x + player.vx * dt))
        player.y = Math.min(ground() - BODY_H, player.y + player.vy * dt)
        if (player.y >= ground() - BODY_H) {
          player.y = ground() - BODY_H
          player.vy = 0
          player.onGround = true
          player.airDashing = false
          player.airDashUsed = false
        }
      } else {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
        if (dir !== 0) {
          player.vx += dir * ACCEL * dt
          player.facing = dir > 0 ? 1 : -1
        } else {
          const drop = FRICTION * dt
          player.vx = Math.abs(player.vx) <= drop ? 0 : player.vx - Math.sign(player.vx) * drop
        }
        player.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, player.vx))

        player.vy += GRAVITY * dt
        player.x += player.vx * dt
        player.y += player.vy * dt

        const wasFalling = !player.onGround && player.vy > 0
        if (player.onGround) player.airDashing = false
        const floor = ground() - BODY_H
        if (player.y >= floor) {
          player.y = floor
          player.vy = 0
          if (wasFalling) playSound("land", 0.4)
          player.onGround = true
          player.airDashUsed = false
        } else {
          player.onGround = false
        }
        player.x = Math.max(0, Math.min(width - BODY_W, player.x))
      }

      // Charge level feedback: the max loop once the shot would be charged.
      if (player.chargeHeld) {
        const held = (performance.now() - player.chargeStart) / 1000
        if (held >= CHARGE_FULL && !maxCharge()) {
          setMaxCharge(true)
          chargeHandle?.max()
        }
      }

      // Bullets.
      for (const bullet of bullets) {
        bullet.x += bullet.vx * dt
        const hit = characterAt(bullet.x, bullet.y)
        if (hit) scatter(hit)
      }
      bullets = bullets.filter((bullet) => bullet.x > -20 && bullet.x < width + 20)

      // Scattered characters fly out and snap back when their time is up.
      for (const [el, item] of loose) {
        item.life -= dt * 1000
        if (item.life <= 0) {
          el.style.transform = item.origin.transform
          el.style.position = item.origin.position
          el.style.left = item.origin.left
          el.style.top = item.origin.top
          el.style.opacity = ""
          loose.delete(el)
          continue
        }
        item.vy += GRAVITY * 0.5 * dt
        item.x += item.vx * dt
        item.y += item.vy * dt
        el.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px) rotate(${(item.x * 0.2).toFixed(1)}deg)`
        el.style.opacity = String(Math.max(0, Math.min(1, item.life / RESPAWN_MS + 0.2)))
      }
    }

    const stateFor = (): AnimationState => {
      if (player.shootTimer > 0) return player.shootCharged ? "shootCharged" : "shoot"
      if (player.chargeHeld) return "charge"
      if (player.onWall) return "wallslide"
      if (player.dashTimer > 0 && player.airDashing) return "airdash"
      if (player.wallLock > 0 && !player.onGround) return "walljump"
      if (!player.onGround) return player.vy < 0 ? "jump" : "fall"
      if (player.dashTimer > 0) return "dash"
      return Math.abs(player.vx) > 5 ? "walk" : "idle"
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      if (image.complete)
        drawFrame(ctx, image, frameAt(stateFor(), player.animTimer), player.x, player.y, player.facing)

      for (const bullet of bullets) {
        const gradient = ctx.createRadialGradient(bullet.x, bullet.y, 0, bullet.x, bullet.y, bullet.radius)
        gradient.addColorStop(0, bullet.charged ? "#eafff1" : "#dff4ff")
        gradient.addColorStop(0.5, bullet.charged ? "#39ff88" : "#5cc8ff")
        gradient.addColorStop(1, "rgba(57,255,136,0)")
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      if (player.chargeHeld) {
        const held = Math.min(1, (performance.now() - player.chargeStart) / 1000 / CHARGE_FULL)
        const radius = 6 + held * 14
        const tip = muzzle()
        const gradient = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, radius)
        gradient.addColorStop(0, `rgba(234,255,241,${0.4 + held * 0.5})`)
        gradient.addColorStop(1, "rgba(57,255,136,0)")
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(tip.x, tip.y, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      step(dt)
      draw()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("keyup", onKeyUp, true)
    window.addEventListener("resize", onResize)

    onCleanup(() => {
      cancelAnimationFrame(raf)
      window.removeEventListener("keydown", onKeyDown, true)
      window.removeEventListener("keyup", onKeyUp, true)
      window.removeEventListener("resize", onResize)
      chargeHandle?.stop()
      for (const [el, item] of loose) {
        el.style.transform = item.origin.transform
        el.style.position = item.origin.position
        el.style.opacity = ""
      }
    })
  })

  return (
    <div class="makai-megaman" style={{ position: "fixed", inset: "0", "z-index": "2147483000", "pointer-events": "none" }}>
      <canvas
        ref={canvas}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          "pointer-events": "none",
          "image-rendering": "pixelated",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "12px",
          bottom: "12px",
          padding: "6px 10px",
          "border-radius": "6px",
          background: "rgba(10, 21, 38, 0.75)",
          color: "#a9e4ff",
          "font-family": "monospace",
          "font-size": "12px",
          "line-height": "1.5",
        }}
      >
        <div>⚡ Mega Man X — A/D andar · W/espaço pular/wall jump · L dash · K carregar e soltar atirar · parede: segure a direção para escorregar · ESC sair</div>
        <div style={{ color: maxCharge() ? "#eafff1" : charging() ? "#39ff88" : "#5c6f88" }}>
          {maxCharge() ? "● carga máxima!" : charging() ? "● carregando…" : "○ buster"}
        </div>
      </div>
    </div>
  )
}
