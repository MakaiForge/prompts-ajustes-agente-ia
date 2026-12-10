# MAKAI AI TOOLKIT — Status

## Integrado no fork/build
- Knowledge (runtime + assets/unrestricted): `dev/`, `gamedev/`, `research/`, `prompt-engineering/`, `agents/`, `creative-engine/` + `INDEX.md`/`selector.md`/`AGENTS.md` atualizados.
- Skills (assets/opencode-defaults/skills): systematic-debugging, code-modularization, repository-analysis, web-research, github-research, prompt-engineering, prompt-injection-testing, pixel-art-development, game-prototyping, agent-development, software-architecture, test-driven-development, code-review, knowledge-management, ast-refactoring, repomix-workflow.
- Tool nativa Code Mode (core): `packages/core/src/tool/plugin/makai-toolkit.ts` registrado em `packages/core/src/plugin/internal.ts` (`dev.inspect_project`, `dev.count_tokens`, `dev.pack_repository`).
- MCP opcionais desabilitados por padrão: `playwright`, `repomix`, `crawl4ai` em `packages/cli/assets/opencode-defaults/opencode.jsonc` e `mcp-index.json`.
- Creative Engine nativo: `packages/app/src/shell/creative-engine/*` (manifest/runtime/css/svg/canvas2d/webgl/webgpu/presets/fallback).
- 2API chat-open/restart/sync/stop + fallback de modelo inválido + plugin fallback vendorizado (sessão anterior).

## Validação
- `packages/core` typecheck:tsc OK.
- Build linux-x64 single OK.
- Binário copiado: `/home/cas/Desktop/makai`.

## Pendências externas (dependem de ambiente/serviço, não código do fork)
- Instalar/rodar binários/serviços opcionais: Playwright browsers, repomix, SearXNG, Crawl4AI, ast-grep, dependency-cruiser (quando/quiser). MCPs já ficam pré-configurados e desligados.
- Adapters lazy de libs pesadas (three/pixi/tsparticles/lottie/rive/matter/rapier/ogl/regl) — adicionar sob demanda por bundle/licença.
- UI dedicada “MAKAI AI TOOLKIT” (telas/controles) — base pronta (tools/skills/knowledge); UI pode ser expandida depois sem quebrar runtime.
