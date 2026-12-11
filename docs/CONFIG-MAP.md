# Makai / OpenCode — mapa de configuração

> Objetivo: evitar confusão. Makai é um fork do OpenCode; alguns nomes `opencode.*` são mantidos por compatibilidade.

## Onde fica (paths reais)
- **Config do usuário (Makai):** `~/.config/makai/` (ou `$MAKAICODE_CONFIG_DIR` / `$OPENCODE_CONFIG_DIR`).
- **Dados/serviços:** `~/.local/share/makai/` (ou `$MAKAICODE_DATA_DIR`).
- **Config do OpenCode oficial (compat):** `~/.config/opencode/`.

## Arquivos (qual é qual)
| Arquivo | Papel | Quem mexe |
|---|---|---|
| `~/.config/makai/opencode.jsonc` (ou `makai.jsonc`/`makai.json`/`opencode.json`) | **Config principal** (provedores, modelos, plugins, policies, agente). O Makai lê esses nomes. | você / Makai (merge) |
| `~/.config/makai/opencode2api.provider.json` | snippet gerado do provider 2API (referência). | gerado automaticamente |
| `~/.config/makai/opencode-fallback.jsonc` | config do plugin de fallback (retry/429/cooldown/modelos alternativos). | você (ajustar `fallback_models`) |
| `~/.local/share/makai/opencode2api/config.json` | config do gateway 2API (listen, webui, anonymous, keys, upstream). | Makai / WebUI 2API |
| `~/.local/share/makai/opencode2api/connection.json` | conexão local (api/webui/usuário/senha/key) — **sensível**. | gerado automaticamente |
| `~/.local/share/makai/opencode2api/*.log` / `status.json` | logs e status do 2API. | gerado automaticamente |
| `~/.local/share/makai/state/bootstrap.json` | estado do bootstrap (componentes instalados). | bootstrap |
| `~/.local/share/makai/mcp/managed.json` | registro **gerado** dos MCPs instalados (`_managed.present/bin`). Não editar à mão. | bootstrap |
| `~/.config/makai/mcp-index.json` | descrição/tags/`always_on` por MCP (ativação contextual). | você / router |

## O que atualizar / quando
- **Adicionar/ativar IAs do 2API:** automático ao abrir o chat (Makai sobe 2API, lê `/v1/models` e mescla o provider nos configs Makai + `~/.config/opencode`). Manual: `makai opencode2api start` / sync.
- **Fallback quando der 429/limite/erro:** edite `~/.config/makai/opencode-fallback.jsonc` e defina `fallback_models` (cadeia de modelos alternativos reais). Sem cadeia, não há para onde trocar.
- **Senha/contas do 2API:** WebUI `http://127.0.0.1:8081` (1º boot senha padrão `1234567890`) ou `makai opencode2api password --set`.
- **Não renomeie** `opencode.jsonc` → só `makai` sem necessidade: o loader aceita ambos; manter ambos garante compatibilidade.

## MCP (resumo)
- Fonte: `packages/cli/assets/mcp/catalog.json` + `packages/cli/assets/mcps/<id>/` + `packages/cli/src/bootstrap.ts`.
- Runtime gerado: `~/.local/share/makai/mcps/<id>/bin/` (e `scripts/local/mcp-bin/` dos extras) + `mcp/managed.json`.
- Ativação: `mcp.servers` no config + `mcp-index.json` (tags/`always_on`); descoberta progressiva pelo router.
- Antes de alterar MCP, siga `docs/MCP-BACKUP-ROLLBACK.md` (backup verificável + rollback).

## Regras
- 2API só sobe quando o chat abre e para ao fechar o Makai (sem systemd).
- Não coloque segredos em arquivos versionados; `connection.json` é local.
