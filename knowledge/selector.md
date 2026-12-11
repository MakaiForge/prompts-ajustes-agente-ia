# Knowledge Selector

Task-based loading rules. Load the minimum useful set for the task, never everything.

**Atalho:** ler `knowledge/INDEX-RUSSO.md` primeiro (tabela curta). Depois, se precisar, `knowledge/INDEX.md`.

## Regras de carga (por tarefa)

| Tarefa | Carregar |
|---|---|
| Implementar feature / refatorar / escolher abordagem / código não-trivial | `protocols/confirmacao-entendimento.md` + knowledge da área (via INDEX) |
| Permissões / instalar pacote / mudar config permanente / MCP / modelo | `agents/permissions.md` |
| Backup / rollback / alterar ou instalar MCP / sistema MCP | `protocols/mcp-backup-rollback.md` + `agents/permissions.md` |
| Tool trava / standby / timeout / "nunca parar" | `protocols/tool-resilience.md` + `protocols/mcp-contextual.md` |
| Diagnóstico de app GUI / Steam / jogo não abre / stdout vazio / processo desanexado | `protocols/anti-loop.md` + `linux/gui-process-diagnosis.md` |
| MCP por contexto / recompilar a conversa | `protocols/mcp-contextual.md` |
| Baseline CLI / rea-mcp / port / relink | `protocols/PROMPT-resolver-pendencias-port-baseline.md` + resiliência |
| Compaction / contexto / resumo / memória de sessão | `makai-compaction-architecture.md` + código `packages/core/src/session/{compaction,history,runner/to-llm-message,memory/manifest}.ts` |
| regras de uso dev-intel/eng-tools/gf-gfx | `protocols/dev-intelligence.md` |
| engineering toolkit / tool registry / capabilities / workflow | `eng-tools` |
| code intelligence / repo map / diagnostico / memoria / learning | `dev-intel` + ferramentas locais (rg/git/tsc/ruff) |
| cliente GF / NIF / DDS / SMP / FSM / viewer / remaster gráfico | `protocols/mcp-contextual.md` + MCP `gf-gfx` (scripts bundled em `packages/cli/assets/mcps/gf-gfx/`) |
| Edição de `.ini` GF / Collection | `grandfantasia/` (encoding, geometria) |
| Frontend / CSS / Electron | `css/`, `electron/`, `js-ts/` relevantes |
| Wayland / X11 / tema / painel | `linux/` (wayland, x11) |
| Build Makai / distribuição | `makai/`, `cicd/` |
| Comando/build/teste/download demorado / background / job / continuar após terminar | `protocols/background-jobs.md` |
| GitHub repo / remote / auth / push / pull / release / sync | `research/github-ops.md` + `research/github-research.md` |
| Correção do usuário / erro recorrente / regra aprendida | `agents/session-continuity.md` (+ thatch/memória do projeto; registrar regra concreta, sem duplicar) |

## Princípios
- Antes de código não-trivial: sempre `protocols/confirmacao-entendimento.md` (entender → pesquisar → propor melhor → confirmar).
- Um arquivo de knowledge por necessidade real; leia o índice (`INDEX.md`) e só então o arquivo.
- Protocolo de resiliência e MCP contextual são sempre aplicáveis a tarefas com ferramentas.
- Ao recompactar a conversa, reavalie: manter | atualizar | retirar knowledge e MCPs ativos.

- Se pedido envolver MCP router/seleção dinâmica/ferramentas MCP/contexto: ler `mcp-intelligence-uso.md`; no fork Makai_coder, ver também `docs/MCP-INTELLIGENCE-ENGINE.md` e `packages/core/src/mcp/intelligence.ts` + `packages/core/src/tool/plugin/mcp-router.ts`.

- MCP/router/seleção de ferramentas/muitos MCPs: `mcp-intelligence-uso.md` (use mcp_search_tools -> mcp_get_tool_details -> mcp_call_tool; não dumpar schemas).


## Creative Engine / Wallpaper / Fundo animado / Efeitos visuais
- `creative-engine/creative-engine.md`
- `creative-engine/catalog.md`
- `wallpaper-engine/` (quando integrar wallpaper do desktop/Wayland/X11)

## Dev / Arquitetura / Debug / Modularização
- `dev/INDEX.md` (comece aqui)
- `dev/architecture.md`, `dev/modularization.md`, `dev/ast-analysis.md`, `dev/testing.md`, `dev/debugging.md`, `dev/repomix.md`

## Game Dev / Pixel Art
- `gamedev/INDEX.md`
- `gamedev/engines.md`, `gamedev/pixel-art.md`, `gamedev/sprites.md`, `gamedev/animation.md`, `gamedev/rendering.md`, `gamedev/performance.md`

## Pesquisa / Fontes / GitHub / Crawling
- `research/INDEX.md`
- `research/search-engines.md`, `research/crawling.md`, `research/github-research.md`, `research/github-ops.md`, `research/source-verification.md`, `research/citations.md`

## Prompt Engineering / Skills / Segurança de Prompt
- `prompt-engineering/INDEX.md`
- `prompt-engineering/techniques.md`, `prompt-engineering/agent-design.md`, `prompt-engineering/skills.md`, `prompt-engineering/prompt-injection.md`, `prompt-engineering/evaluation.md`

## Agentes / Tools / MCP / Continuidade
- `agents/INDEX.md`
- `agents/architecture.md`, `agents/tool-registry.md`, `agents/permissions.md`, `agents/context-management.md`, `agents/session-continuity.md`
- `protocols/background-jobs.md` (execução longa em background + retomada automática)

## UI / Glass / Terminal / Electron
- `ui/INDEX.md`
- `ui/design-system.md`, `ui/transparency.md`, `ui/terminal-ui.md`, `ui/electron-ui.md`, `ui/animations.md`, `ui/activity-visualization.md`, `ui/performance.md`
