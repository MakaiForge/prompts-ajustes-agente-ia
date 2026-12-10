# Makai — Índice de componentes adicionados (manifest/build)

Fonte canônica: `packages/cli/assets/manifest.json` + `docs/BUILD-INVENTORY.md`.

## Agents (pack unrestricted)
- `unrestricted/agents/unrestricted.md` (primary)
- `unrestricted/agents/analista.md` (subagent)
- `unrestricted/agents/redteam.md` (subagent)

## Contrato/commands/plugins
- `unrestricted/AGENTS.md`
- `unrestricted/commands/unrestricted.md`
- `unrestricted/plugins/unrestricted-boost.ts`

## Knowledge
- `unrestricted/knowledge/` (diretório completo; ver `knowledge/INDEX.md` dentro do pack)

## Defaults/opencode
- `opencode-defaults/agents`, `commands`, `skills`, `scripts`, `glossaries`, `themes`, `plugins`
- `opencode-defaults/mcp-index.json`, `opencode.jsonc`, `opencode-fallback.jsonc`, `CONFIG-MAP.md`

## Infra/runtime embutida
- `scripts/` (local/mcp-bin + install-audio-tools + mcp-health)
- `opencode2api` (por plataforma)
- `mcps` (assets/mcps — embutido no CLI completo; **não usar --skip-mcps em release**)

## Desktop
- Electron app (`packages/desktop/`)
- Sidecar CLI completo `resources/makai-cli(.exe)`

## Regra
Ao adicionar módulo/agent/tool/MCP/knowledge: atualizar manifest + assets + este índice + BUILD-INVENTORY + release notes.


## PENDÊNCIAS ABERTAS (2API/Multi-chat)
- **ABERTO / NÃO CONCLUÍDO**: ver `docs/PENDENCIAS-2API-MULTICHAT.md` (multi-chat, recovery 2API, métricas reais, comandos/sessões, smoke tests Linux terminal + Windows CMD + desktop). Próxima IA/build deve continuar por esse arquivo antes de declarar pronto.

## PENDÊNCIAS ABERTAS (Lean/Auditor)
- **ABERTO / NÃO IMPLEMENTADO**: ver `docs/PENDENCIAS-LEAN-AUDITOR.md` (Lean4 + lean-lsp-mcp + Makai Code Auditor + UI/comandos/agentes). Regra já aplicada: IA pergunta antes de rodar auditoria/análise em código recém-criado.
