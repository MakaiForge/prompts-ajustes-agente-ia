# Terminal UI

## Bootstrap CLI
- `packages/cli/src/bootstrap.ts` emite progresso com fase (`scan/install/verify`), percentual, componente e status.
- TTY: header ASCII "MAKAI" roxo/azul + barra de progresso colorida.
- Quiet mode: só mostra início/fim/falhas/instalação real (evita spam).
- `makai bootstrap status` mostra último progresso (%/fase).

## TUI
- Mini TUI: `packages/tui/src/mini/*`.
- Tema: `packages/tui/src/mini/theme.ts` + JSON em `packages/tui/src/theme/assets/v2/`.
- Padrões: tema `system` por default (bootstrap `ensureCliTheme`), thinking/tools/shell output visíveis por default no mini runtime.
- Spinner/indicadores: usar componentes existentes (`@opencode/ui/*`/TUI). Não simular atividade.
