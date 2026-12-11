# Correção — MCP gerenciado indisponível (`/mcps/...`) — 2026-12-11

## Sintoma

Componente `mcp.servers.makai-forger-proton` como `failed`:

```
MCP server binary not found: /mcps/makai-forger-proton/bin/forge-proton-mcp
```

O binário existe em `~/.local/share/makai/mcps/makai-forger-proton/bin/forge-proton-mcp`.
O mesmo valia para `computer`, `makai-forger-system`, `makai-forger-download`, `forge-tools`,
`wine-tools`, `electron-tools`, `makaicode-tools` e `aleph`.

## Causa raiz

O config usa caminho simbólico `{env:MAKAICODE_DATA_DIR}/mcps/...`. O loader expande a
variável a partir de `process.env`. Nesta máquina coexistem dois servidores:

| PID | Executável | MAKAICODE_DATA_DIR | Resultado |
|---|---|---|---|
| 1681906 | `makai serve --service` (fork) | sim | conecta |
| 1293100 | `bilder/opencode2api_v1.5.2_linux_amd64/opencode serve --service` (upstream) | não | `/mcps/...` → falha |
| 1042336 | `/home/cas/Desktop/makai (deleted)` (build antigo) | não | stale |

O `opencode` empacotado no bundle opencode2api é o **upstream**, não o fork: não contém
`MAKAICODE_*` e não aplica os defaults de `packages/cli/src/index.ts`. Sem a variável,
`{env:MAKAICODE_DATA_DIR}` vira vazio e o caminho vira `/mcps/...` (inexistente).
Log: `~/.local/share/makai/log/opencode.log:17122` ("mcp server binary not found; keeping it disabled").

Não era falta de binário, credencial ou dependência.

## Correção

1. **Código do fork** (commit `e616171`, branch `ui-audit-fixes`):
   `packages/core/src/config/variable.ts` resolve `{env:MAKAICODE_DATA_DIR}`,
   `{env:MAKAICODE_CONFIG_DIR}` e `{env:HOME}` para o default XDG canônico quando ausentes.
   Teste: `packages/core/test/config/config.test.ts` ("resolves managed roots to XDG defaults...").
   Doc no fork: `docs/CORRECOES-MCP-ENV-2026-12-11.md`.
2. **Ambiente da sessão:** `~/.config/environment.d/makai.conf` com
   `MAKAICODE_DATA_DIR=$HOME/.local/share/makai` e `MAKAICODE_CONFIG_DIR=$HOME/.config/makai`;
   `systemctl --user import-environment MAKAICODE_DATA_DIR MAKAICODE_CONFIG_DIR`.
3. **Launchers do bundle opencode2api** (`opencode2api-iniciar.sh`, `abrir-opencode.sh`):
   exportam as duas variáveis antes de iniciar o `opencode` upstream.

## Verificação

- `bun run script/test.ts test/config/config.test.ts -t "resolves managed roots"` → 1 pass / 0 fail.
- `bun run typecheck` (packages/core) → 0 erros em 2.156 arquivos / 2 projetos.

## Prevenção

- Qualquer build futura do fork resolve as raízes no loader, sem depender do env do lançador.
- Launchers que chamam `opencode` upstream devem sempre exportar `MAKAICODE_DATA_DIR`/`MAKAICODE_CONFIG_DIR`.
- Configs versionadas continuam usando `{env:...}` (nunca caminho absoluto de máquina).
