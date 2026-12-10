# greenhill

A faithful, playable Green Hill Zone Act 1 overlay for the Makai Coder shell (Sonic 1 port).
Toggled with Ctrl+Shift+S; see `docs/GREENHILL-SONIC-OVERLAY.md` at the repo root for the full
design, fidelity notes and verification steps.

Entry point: `sonic.tsx` (`SonicOverlay`). Simulation: `world.ts` -> `player.ts` -> `physics.ts` /
`collision.ts`. Rendering: `render.ts`.

## Checking

```
bun packages/app/src/shell/greenhill/check.ts
```

Runs every check in one go, one line each, and exits non-zero if any fails:

| Check      | What it proves                                                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `decoders` | `decode.test.ts` passes: exact tile counts, packed words, and no infinite loop on truncated input.                                                                                                                                                                                   |
| `assets`   | Every embedded asset from `data/assets.ts` is non-empty.                                                                                                                                                                                                                             |
| `tables`   | The sine and angle tables load.                                                                                                                                                                                                                                                      |
| `quality`  | `sweep()` in `quality.ts`: 360 scripted frames keep the player finite and inside the level, the camera finite, every frame drawing pixels, and the run deterministic. It reports the first frame that breaks each invariant, so it finds a floor/wall bug instead of crashing on it. |
| `escapes`  | No line here has an eaten string/regex escape (the bug that once broke `music.ts`), via `@opencode/util/escape-check`.                                                                                                                                                               |

## Ferramentas de pixel art / jogo

Reaproveitáveis por qualquer port de jogo ou editor de sprites:

| Arquivo           | Uso                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `png.ts`          | `encodePng(rgba, width, height)` → PNG RGBA8 pronto para gravar; os scripts de render usam ele em vez de reimplementar CRC/IHDR. |
| `render-check.ts` | Desenha o frame atual do mundo num framebuffer 320x500 e grava `/tmp/makai/sonic-render.png` (mostra pixel count opaco).         |
| `render-test.ts`  | Renderiza o mapa GHZ inteiro em 1024x640 a partir das tiles/blocos com paleta por linha; grava `/tmp/makai/ghz-render.png`.      |
| `sonic-zoom.ts`   | Zoom 8x do sprite do Sonic sobre xadrez (para revisar pixel art com transparência); grava `/tmp/makai/sonic-zoom.png`.           |
| `quality.ts`      | Sweep headless por N frames com invariantes por frame (posição finita, dentro do nível, frame desenhado, determinismo).          |

Rodar um render avulso:

```
bun packages/app/src/shell/greenhill/render-test.ts   # grava o PNG do mapa
bun packages/app/src/shell/greenhill/quality.ts 600   # relatório de 600 frames
```

Todos aceitam o caminho de saída via constante no topo do arquivo (scripts de dev, não fazem parte do
overlay em produção).

`bun packages/app/src/shell/greenhill/quality.ts 600` prints the
report for any frame count, and `quality.test.ts` keeps the default sweep as a regression test.
