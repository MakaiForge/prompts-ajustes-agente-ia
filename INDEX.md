# Índice (prompts-ajustes-agente-ia)

Repo público de prompts/agents/knowledge/docs para o MakaiCode (histórico + atualização).

## Estrutura
- `AGENTS.md` — instruções globais do agente.
- `agents/` — definições de agentes.
- `commands/` — comandos/prompts de operação.
- `skills/` — skills/prompts especializados.
- `knowledge/` — base de conhecimento (selector + INDEX + domínios).
- `prompts/` — prompts e tarefas de auditoria/ajuste.
- `docs/` — notas, fluxo de atualização, releases e correções documentadas (ex.: `docs/BUGS-TODOWRITE-2026-12-12.md`, patches em `docs/fixes/`).
- `manifests/` — manifestos de update (SHA256/size/origem).
- `scripts/` — validação de manifesto.
- `mcp-index.json`, `CONFIG-MAP.md` — índices/config-map (referência).

## Não inclui
- temas (`themes/`) — fora do escopo deste repo.
- segredos/tokens/chaves privadas.
- binários grandes, dist, caches.

## Atualização (resumo)
1. Backup zip local do knowledge/AGENTS.
2. Ajustar/testar.
3. Documentar bug/causa/evidência.
4. Commit seletivo + push explícito.
5. Atualizar manifesto com SHA256/size do artefato.

Ver `docs/AGENT-KNOWLEDGE-UPDATE-FLOW.md`.
