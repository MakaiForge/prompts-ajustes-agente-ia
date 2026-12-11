# Release note — MCP Python runtime (CPython 3.10 via uv) + abas de status (2026-12-11)

## Resumo
Correção da falha do MCP Linux (`linux-mcp-server`) com `exit 127` / "CPython 3.10 portátil não encontrado". Adicionada superfície real de status (Bootstrap/Update/Agent Lab) no diálogo Makai.

## Causa raiz (evidência)
- `packages/cli/assets/mcps/mcp-python/bin/linux-mcp` chama `mcp-python-setup.sh` quando falta `venv/bin/linux-mcp-server`.
- `mcp-python-setup.sh` procurava Python 3.10 apenas em `MAKAICODE_PYTHON310` ou `~/.pyenv/versions/*/bin/python3.10` e uv apenas em `MAKAICODE_UV`/`~/.pyenv/bin/uv`/PATH; sem Python 3.10 saía com `exit 127` e a mensagem da UI.
- No host havia `uv` em `~/.local/bin/uv`, mas sem CPython 3.10 gerenciado no layout esperado. Nenhum provisionamento automático de CPython 3.10 existia.

## O que foi corrigido
- `packages/cli/assets/mcps/mcp-python/bin/mcp-python-setup.sh`:
  - resolve `uv` também em `~/.local/bin`/`~/.cargo/bin`/`~/.pyenv/bin`;
  - usa `uv python find/install 3.10 --managed-python` (idempotente) para provisionar CPython 3.10 gerenciado (python-build-standalone via uv);
  - define `UV_PYTHON_INSTALL_DIR=$MAKAICODE_DATA_DIR/python/runtimes` e `UV_CACHE_DIR=$MAKAICODE_DATA_DIR/python/cache` (controlado pelo Makai);
  - cria venv 3.10 isolado em `<DATA>/mcps/mcp-python/venv` e instala deps (`gdb-mcp`/`linux-mcp-server`/`ghidra-src` quando presente).
- `packages/cli/src/bootstrap.ts`: após sync de MCPs, dispara preparo best-effort em background do runtime MCP Python quando `uv` existe e o venv 3.10 não está pronto (não bloqueante, log em `<data>/log/mcp-python-bootstrap.log`).
- `packages/cli/src/commands/commands.ts` + `packages/cli/src/commands/handlers/bootstrap/python.ts`: novo comando `makai bootstrap python` para preparar/verificar o runtime MCP Python manualmente.
- `packages/cli/src/commands/handlers/bootstrap/status.ts`: mostra estado de uv e do venv Python 3.10 MCP.
- `packages/app/src/shell/makai-onboarding.tsx`: diálogo com 3 abas reais (Bootstrap / Update Servers / Agent Lab), sem progresso falso; mostra estado local real.
- `packages/cli/assets/mcp/python-runtime.json`: manifesto declarativo do runtime MCP Python (uv-managed, CPython 3.10).

## Validação
- `bash -n packages/cli/assets/mcps/mcp-python/bin/mcp-python-setup.sh` OK.
- Revisão estática de fluxo: wrapper -> setup -> uv python install/find -> uv venv --python 3.10 -> pip install deps.
- Não executado: teste E2E de conexão MCP ao vivo; download real do CPython 3.10; teste Windows/macOS.

## Limitações / pendências reais
- Fluxo atual de setup é bash/Linux (`.sh`); Windows precisa de wrappers/fluxo PowerShell equivalentes.
- Primeiro preparo pode baixar CPython 3.10 via uv (rede necessária); depois fica local.
- Não foi criado/empurrado pacote binário de Python no Git; não foi usado token de GitHub. Distribuição usa uv-managed python (fonte upstream do uv) sob diretório de dados do Makai.
- "Update Servers" / "Agent Lab Git" na UI mostram estado local real; sync Git remoto/manifesto de release completo e renderers Kitty/ANSI/Windows dedicados permanecem pendentes.
