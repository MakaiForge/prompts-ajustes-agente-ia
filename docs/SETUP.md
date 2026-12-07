# Setup — Makai Coder

## Pré-requisitos (dev)

- **Bun**: versão do `packageManager` em `package.json` (atualmente `bun@1.4.4`).
- **Node.js**: recomendado para toolchain/CI.
- **Git**: recomendado para desenvolvimento normal.
- **SO alvo**: Linux/Windows (macOS best-effort).

## Instalação (dev)

```bash
bun install
```

## Verificação básica

```bash
bun run typecheck
bun run lint
bun run check
```

## Execução em desenvolvimento

```bash
# TUI/CLI (dev)
bun run dev

# Desktop
bun run dev:desktop

# Web/app
bun run dev:web
```

## Binário Makai (distribuição)

Build local:

```bash
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install
```

Saída:
- `packages/cli/dist/cli-linux-x64/bin/makai`
- `packages/cli/dist/cli-windows-x64/bin/makai.exe`
- `packages/cli/dist/<target>/assets/`

## Primeira execução / bootstrap

No startup, o `makai`:
1. extrai/aplica assets embutidos (`bootstrap-assets/<hash>/`);
2. instala componentes do manifest (config/scripts/mcp-bin/managed-service/download conforme aplicável);
3. grava estado em `<DATA_HOME>/state/bootstrap.json` e progresso em `<DATA_HOME>/state/bootstrap-progress.json`;
4. inicia opencode2api em background (best-effort) e tenta sincronizar provider/modelos.

Comandos úteis:

```bash
makai --version
makai bootstrap status
makai bootstrap run --force
makai doctor
makai mcp doctor
makai mcp status
makai audio doctor
```

## Paths padrão

- Data: `MAKAICODE_DATA_DIR` ou `~/.local/share/makai_coder/`
- Config: `MAKAICODE_CONFIG_DIR` / `OPENCODE_CONFIG_DIR` / `~/.config/opencode/`
- opencode2api: `<DATA_HOME>/opencode2api/` (`config.json`, `connection.json`, `provider-snippet.json`, `status.json`, logs)
- MCPs gerenciados: `<DATA_HOME>/mcps/<id>/...`

## opencode2api

- Desabilitar auto-start: `MAKAICODE_OPENCODE2API_DISABLE=1`
- Binário/config/logs: `<DATA_HOME>/bin/opencode2api*` e `<DATA_HOME>/opencode2api/`
- WebUI/API locais padrão: `127.0.0.1:8081` / `127.0.0.1:8080` (ou o que estiver no `config.json`)
- Modelos: o makai tenta buscar `/v1/models` e mesclar no provider `opencode2api`. Se o opencode2api não tiver contas/modelos configurados, a lista vem vazia.

## Portas

Se a porta do servidor estiver ocupada e `--port` **não** foi passado explicitamente, o makai tenta uma porta livre (`port+1..+20`, depois porta do SO) e loga aviso. Com `--port` explícito, mantém erro.

## Variáveis úteis

- `MAKAICODE_*`, `OPENCODE_*`
- `MAKAICODE_DATA_DIR`, `MAKAICODE_CONFIG_DIR`
- `MAKAICODE_OPENCODE2API_DISABLE=1`
- `MAKAICODE_WHISPER_CPP_BIN`, `MAKAICODE_WHISPER_CPP_MODEL`
- Voz: credenciais de provider no servidor (OpenAI/xAI/Google conforme configuração)

## Problemas comuns

- **`makai` abre mas parece “sem mudança”**: confirme que está executando o binário certo (`--version`/timestamp), feche instância antiga; onboarding só aparece 1x (`localStorage makai.welcome.v1`); tema default novo não sobrescreve tema salvo.
- **Temas transparentes/tema não aplicado**: selecione **Makai** no seletor de temas do app; verifique `~/.config/opencode/opencode.jsonc`.
- **Sem modelos opencode2api**: abra a WebUI do opencode2api, configure contas/modelos, confirme `makai doctor` e reinicie o makai.
- **MCP missing**: rode `makai mcp doctor`; MCPs sem artefato real precisam ser instalados em `<DATA_HOME>/mcps/<id>/bin/...`.
- **Porta ocupada**: sem `--port`, o makai faz fallback automático; com `--port`, escolha outra porta.
- **Voz não funciona**: verificar provider/mic/WebRTC/ffmpeg/modelo whisper.
