# Correção: MCPs gerenciados somem quando MAKAICODE_DATA_DIR não está no ambiente

Data: 2026-12-11
Componente afetado: `mcp.servers.makai-forger-proton` (e todo MCP gerenciado com command simbólico)
Status: CORRIGIDO + TESTADO

## Sintoma

O componente aparece como `failed`:

```
MCP server binary not found: /mcps/makai-forger-proton/bin/forge-proton-mcp
```

O binário real existe e é executável em
`~/.local/share/makai/mcps/makai-forger-proton/bin/forge-proton-mcp`.

## Causa raiz

O config usa caminho simbólico (correto, conforme `docs/LINKS-SIMBOLICOS.md`):

```json
"command": ["bash", "{env:MAKAICODE_DATA_DIR}/mcps/makai-forger-proton/bin/forge-proton-mcp"]
```

O loader expande `{env:MAKAICODE_DATA_DIR}` a partir de `process.env`. Dois caminhos de
inicialização coexistem nesta máquina:

| Processo | Executável | MAKAICODE_DATA_DIR | Resultado |
|---|---|---|---|
| 1681906 | `/home/cas/Desktop/makai serve --service` (fork) | **sim** | MCP conecta |
| 1293100 | `bilder/opencode2api_v1.5.2_linux_amd64/opencode serve --service` (upstream) | **não** | `/mcps/...` → falha |
| 1042336 | `/home/cas/Desktop/makai (deleted)` (build antigo) | **não** | stale, também falha |

O binário `opencode` empacotado no bundle opencode2api é o **upstream**, não o fork: contém
**0** ocorrências de `MAKAICODE_DATA_DIR` (/`MAKAICODE_DATA_DIR ??=`). Ele nunca aplica os
defaults exportados em `packages/cli/src/index.ts:39-40`. Com a variável ausente,
`{env:MAKAICODE_DATA_DIR}` virava string vazia e o caminho resolvia para
`/mcps/makai-forger-proton/bin/forge-proton-mcp` (inexistente).

Log: `~/.local/share/makai/log/opencode.log:17122`
```
mcp server binary not found; keeping it disabled server=makai-forger-proton path=/mcps/...
```

O mesmo ocorreu para `computer`, `makai-forger-system`, `makai-forger-download`, `forge-tools`,
`wine-tools`, `electron-tools`, `makaicode-tools` e `aleph` — todos usam `{env:MAKAICODE_DATA_DIR}`.
Não era específico do proton, nem falta de arquivo/credencial/dependência.

## Correção aplicada

### 1. Loader resolve as raízes mesmo sem env (`packages/core/src/config/variable.ts`)

`{env:MAKAICODE_DATA_DIR}`, `{env:MAKAICODE_CONFIG_DIR}` e `{env:HOME}` agora caem para o
default canônico XDG quando não estão em `process.env` (mesma lógica de
`packages/util/src/global-roots.ts`). Isso impede o vazio → `/mcps/...` em qualquer build
futura, independentemente de quem lança o processo.

### 2. Ambiente da sessão do usuário

`~/.config/environment.d/makai.conf`:
```
MAKAICODE_DATA_DIR=$HOME/.local/share/makai
MAKAICODE_CONFIG_DIR=$HOME/.config/makai
```
seguido de `systemctl --user import-environment MAKAICODE_DATA_DIR MAKAICODE_CONFIG_DIR`.

### 3. Launchers do bundle opencode2api exportam as variáveis

`opencode2api-iniciar.sh` e `abrir-opencode.sh` passam a exportar
`MAKAICODE_DATA_DIR`/`MAKAICODE_CONFIG_DIR` antes de iniciar o `opencode` upstream, já que
esse binário não as define por conta própria.

## Verificação

```bash
cd packages/core
bun run script/test.ts test/config/config.test.ts -t "resolves managed roots"
# 1 pass / 0 fail
```

Teste adicionado: "resolves managed roots to XDG defaults when the process did not export them".

## Prevenção (próximos builds)

- Qualquer build do fork já resolve as raízes no loader, sem depender do env do lançador.
- Launchers distribuídos devem sempre exportar `MAKAICODE_DATA_DIR`/`MAKAICODE_CONFIG_DIR`
  antes de chamar um `opencode` upstream.
- Configs versionadas continuam usando `{env:...}`, nunca caminho absoluto de máquina.
