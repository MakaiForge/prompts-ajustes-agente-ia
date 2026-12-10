# Green Hill Zone overlay (Sonic 1)

A jogável, transparent overlay of Green Hill Zone Act 1 that runs inside the Makai Coder
window, toggled with **Ctrl+Shift+S** (or the `sonic` slash command / command palette).
It is a faithful port of the Sonic 1 disassembly, not an approximation.

## Using it

- **Ctrl+Shift+S** toggles the overlay. It is registered with a `when` predicate, so it
  ranks ahead of `session.archive` (which also binds `mod+shift+s`) while the overlay is
  closed. The archive command stays available in the palette.
- Controls: **A/D** move, **W** look up, **S** duck/roll, **Space/Z/X** jump, **Esc** exit.
- The canvas is transparent and takes no pointer input, so the chat, sidebar, terminal,
  agents and MCPs underneath keep working. The game only draws its own pixels.

## Where it lives

All of it is under `packages/app/src/shell/greenhill/`:

| File | Role |
| --- | --- |
| `sonic.tsx` | The Solid overlay: transparent fixed canvas, capture-phase input, one RAF loop with a fixed 60 Hz step. |
| `world.ts` | Steps the player, the animation, the ring groups and the camera each frame. |
| `player.ts` | `Sonic_Control` and its modes (`Sonic_Modes`), plus `Sonic_Jump`, `Sonic_Floor`, `Sonic_AnglePos`, `Sonic_SlopeRepel`, `Sonic_LevelBound`, `Sonic_ResetOnFloor`. |
| `physics.ts` | Movement constants, `ObjectFall`/`SpeedToPos`, `CalcAngle`, `PlayerState` and `createState`. |
| `collision.ts` | `FindNearestTile`, `FindFloor(2)`, `FindWall(2)` and the Sonic wrappers. |
| `animate.ts` | `Sonic_Animate` with the scripts from `_anim/Sonic.asm`. |
| `camera.ts` | `MoveScreenHoriz` and `ScrollVertical`. |
| `level.ts` | The decoded GHZ1 layout, blocks, chunks, palettes, collision tables and object placements. |
| `sprite.ts` | Sonic mapping and DPLC parsers (`SonicMappingsVer=1`, `SonicDplcVer=1`). |
| `render.ts` | Draws the level and Sonic into a transparent RGBA framebuffer. |
| `tables.ts` | Loads the exact sine and angle tables from the extracted assets. |
| `z80.ts`, `sine.ts` | 16-bit helpers and `CalcSine`. |
| `decode.ts` | Nemesis, Enigma and Kosinski decompressors. |
| `extract.ts` | Regenerates `data/assets.ts` from the local asset archive. |
| `validate.ts`, `smoke.ts`, `render-test.ts`, `render-check.ts` | Verification and debug scripts. |

## Fidelity notes

The port follows the ROM's actual code paths with `FixBugs = 0` (the disassembly's default), so
the "if FixBugs" variants are intentionally **not** applied. Arithmetic keeps the 68000's 16-bit
words (signed position words, 16.16 positions, word speeds). A few details worth recording:

- Mappings and DPLC words are read big-endian, as the 68000 does.
- `collisionIndex` is read from the contiguous `Col_GHZ`..`Col_SBZ` region, not clamped to GHZ.
- Sonic's mappings number tiles from the start of his art, so the render indexes the art
  directly (the art is resident from VRAM `$780`).
- `ScrollVertical`'s bottom-boundary test is an unsigned borrow (`bcs`), so the camera clamps to
  the level bottom instead of wrapping.

## Bugs found and fixed while porting

- `Sonic_Animate`: the frame-duration test was inverted (`bpl .delay` returns while the
  countdown is still positive), so animations never advanced.
- `Sonic_JumpHeight`: the cap condition was inverted, letting a jump rise forever.
- `ScrollVertical`: signed instead of unsigned compare on the bottom boundary.
- `extract.ts`: animation scripts dropped the interval on the label line and ignored decimal
  `fr_*` constants, producing empty wait scripts.

## Regenerating and verifying

```sh
# from the folder holding the sonic/ archive and a s1disasm checkout
bun packages/app/src/shell/greenhill/extract.ts sonic /tmp/s1disasm
cd packages/app && bun run typecheck
cd packages/app/src/shell/greenhill && bun test decode.test.ts && bun smoke.ts
```

Nothing is redistributed: the assets are extracted locally from the user's own archive and
embedded as base64 in `data/assets.ts`. No ROM is included.
