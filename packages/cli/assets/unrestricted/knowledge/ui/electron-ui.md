# Electron UI

## Janela
- Config: `packages/desktop/src/main/windows/appearance.ts` + `defaults.ts`.
- Transparência por opacidade da janela (0-100). <100 => transparent window.
- Título "Makai Coder".

## Home
- `packages/app/src/home/brand.tsx` mostra logo Makai (`packages/app/public/makai-logo.gif/png`) com glow.
- `packages/app/src/home/brand.css` anima glow/float (desativa com `prefers-reduced-motion`).
- `packages/app/src/shell/makai-theme.css` aplica glass ao home-panel e superfícies.

## Bootstrap/onboarding
- `packages/app/src/shell/makai-onboarding.tsx`: tela glass com barra 0-100%, fase scan/install/verify, componentes e status OpenCode2API.
