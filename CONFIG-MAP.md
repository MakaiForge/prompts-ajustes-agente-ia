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

## O que atualizar / quando
- **Adicionar/ativar IAs do 2API:** automático ao abrir o chat (Makai sobe 2API, lê `/v1/models` e mescla o provider nos configs Makai + `~/.config/opencode`). Manual: `makai opencode2api start` / sync.
- **Fallback quando der 429/limite/erro:** edite `~/.config/makai/opencode-fallback.jsonc` e defina `fallback_models` (cadeia de modelos alternativos reais). Sem cadeia, não há para onde trocar.
- **Senha/contas do 2API:** WebUI `http://127.0.0.1:8081` (1º boot senha padrão `1234567890`) ou `makai opencode2api password --set`.
- **Não renomeie** `opencode.jsonc` → só `makai` sem necessidade: o loader aceita ambos; manter ambos garante compatibilidade.

## Regras
- 2API só sobe quando o chat abre e para ao fechar o Makai (sem systemd).
- Não coloque segredos em arquivos versionados; `connection.json` é local.

## Correções
- **2026-12-11 — MCP gerenciado não encontrado (`/mcps/...`)**: o loader resolve `{env:MAKAICODE_DATA_DIR}`/`{env:MAKAICODE_CONFIG_DIR}`/`{env:HOME}` para o default XDG quando a variável não está no processo; launchers do bundle opencode2api exportam as variáveis; `~/.config/environment.d/makai.conf` cobre a sessão. Detalhes: `docs/CORRECAO-MCP-ENV-2026-12-11.md` (fork: commit `e616171`).
- **2026-12-12 — "Todo update failed / No tool named todowrite" ao abrir chats**: `todowrite` é opt-in (`experimental.todo`) e o config default não o habilitava; a falha ficava persistida e reaparecia a cada reabertura. Correção: `experimental.todo: true` no config default (`packages/cli/assets/opencode-defaults/opencode.jsonc`), timeline oculta falha de `todowrite`, guard no `script/preflight.ts`. Para o app já instalado: `"experimental": { "todo": true }` em `~/.config/makai/opencode.json` (ou `OPENCODE_FLAGS=todo`). Detalhes: `docs/BUGS-TODOWRITE-2026-12-12.md` e patch `docs/fixes/0001-fix-todowrite.patch` (fork: commit `4888c96`).
