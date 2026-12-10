# Design System (real)

## TUI
- Temas: `packages/tui/src/theme/` (JSON em `assets/v2/*.json`, loader em `index.ts`).
- Tema Makai: `packages/tui/src/theme/assets/v2/makai.json` (paleta roxo/azul escura).
- Mapeamento runtime: `packages/tui/src/mini/theme.ts` (`map()` converte tema -> cores do mini TUI; fundos transparentes para vidro/terminal).
- Config/seleção: `packages/cli/src/bootstrap.ts` (`ensureCliTheme()` define `system` se não houver tema).

## Desktop/Electron (app)
- CSS tema Makai: `packages/app/src/shell/makai-theme.css` (glow, bordas, glass em home/panels/popovers/toasts).
- Home brand: `packages/app/src/home/brand.tsx` + `packages/app/src/home/brand.css` (logo Makai, glow, ASCII).
- Onboarding/bootstrap UI: `packages/app/src/shell/makai-onboarding.tsx`.
- Tema UI base: `packages/ui/src/theme/themes/*.json` e componentes `@opencode/ui/*`.

## Direção Makai Glass
- Roxo/violeta/azul/ciano, superfícies translúcidas, blur leve, bordas suaves.
- Evitar cor fixa espalhada; preferir tokens/CSS vars existentes.
