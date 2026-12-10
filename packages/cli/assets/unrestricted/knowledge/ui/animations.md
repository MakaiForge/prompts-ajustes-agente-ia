# Animações

## Existentes
- Home brand glow/float (`home/brand.css`).
- Matrix rain (`shell/matrix-rain.ts`) para temas Makai.
- Spinners/streaming da UI (`@opencode/ui`).
- Transições CSS leves (hover/focus/toast/progress bar).

## Regras
- Animar `opacity/transform` quando possível.
- Não animar continuamente sem atividade.
- Respeitar `prefers-reduced-motion`.
- Sem timers/listeners vazando; limpar no dispose/unmount.
