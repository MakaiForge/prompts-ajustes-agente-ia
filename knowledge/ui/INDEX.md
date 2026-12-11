# UI / Makai Glass UI

## Objetivo
Manter consistência visual do Makai (TUI + Desktop/Electron) com transparência, tema roxo/azul, animações leves e componentes reais.

## Arquivos
| Arquivo | O que cobre |
|---|---|
| `design-system.md` | Tokens/temas existentes e onde editar |
| `transparency.md` | Transparência TUI/Electron e limites |
| `terminal-ui.md` | TUI mini, tema, bootstrap CLI |
| `electron-ui.md` | Home/Electron, janela, logo, CSS glass |
| `animations.md` | Animações existentes e regras de performance |
| `activity-visualization.md` | Indicadores reais (status/ferramentas/streaming) |
| `performance.md` | Regras de desempenho/acessibilidade |

## Regras
- Não inventar estado de IA/ferramenta; mostrar só eventos reais.
- Reutilizar tokens/temas existentes antes de criar novos.
- Transparência não pode prejudicar legibilidade/seleção/foco.
- Respeitar `prefers-reduced-motion`.
- Mudanças de UI entram em `packages/app`, `packages/tui`, `packages/ui`, `packages/desktop` e assets; knowledge vai nos dois caminhos.
