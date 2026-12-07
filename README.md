# Makai Coder (fork do OpenCode)

Fork do [OpenCode](https://github.com/anomalyco/opencode) organizado como monorepo Bun + Turbo.  
Foco atual: **Linux + Windows** (macOS fora de escopo).

## Estado rápido

- Binário CLI: `makai` (`packages/cli/script/build.ts`).
- Bootstrap de 1ª execução: `packages/cli/src/bootstrap.ts` (manifest v6, estado/progresso/lock).
- opencode2api local gerenciado em background: `packages/cli/src/opencode2api.ts` (config segura, logs, sync `/v1/models`, merge best-effort de provider).
- Onboarding gráfico inicial no app: `packages/app/src/shell/makai-onboarding.tsx`.
- Tema padrão desktop: Makai (`mytheme`).
- MCP runtime no core + catálogo/doctor no CLI; **nem todos os MCPs têm binário real empacotado**.

**Leia primeiro para handoff completo:** [`docs/STATUS-HANDOFF.md`](docs/STATUS-HANDOFF.md)

## Estrutura

- `packages/`
  - `core/` — sessão, MCP, voz, config, providers
  - `server/` — servidor/API HTTP
  - `cli/` — CLI, bootstrap, opencode2api, build
  - `app/` — app web/UI compartilhada
  - `desktop/` — app desktop Electron
  - `tui/` — interface terminal
  - `ui/`, `sdk/`, `plugin/`, `util/`, ...
- `script/` — scripts de build/utilitários
- `docs/` — documentação do fork

## Comandos (dev)

```bash
bun install
bun run typecheck
bun run lint
bun run check

# execução
bun run dev
bun run dev:desktop
bun run dev:web
```

## Build binário

```bash
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install
```

Saída: `packages/cli/dist/<target>/bin/makai(.exe)`.

## Comandos úteis (binário)

```bash
makai --version
makai bootstrap status
makai bootstrap run --force
makai doctor
makai mcp doctor
makai audio doctor
makai opencode2api password                 # mostra o login do WebUI
makai opencode2api password --set <senha>   # troca a senha e reinicia o gateway
```

## Paths padrão

- Data: `~/.local/share/makai_coder/` (ou `MAKAICODE_DATA_DIR`)
- Config: `~/.config/opencode/` (ou `MAKAICODE_CONFIG_DIR`/`OPENCODE_CONFIG_DIR`)
- opencode2api: `<DATA_HOME>/opencode2api/`

## Limitações atuais (honestas)

- Nem todos os MCPs do catálogo têm artefato/binário real empacotado; `makai mcp doctor` mostra missing.
- Modelos opencode2api só aparecem se o serviço local tiver contas/modelos configurados no WebUI (`/v1/models`).
- Onboarding gráfico é simples (status/link/diagnóstico), não wizard completo de configuração.
- Merge automático de provider em JSONC é best-effort.
- `.opencode/opencode.jsonc` ainda contém paths absolutos legados.
- Sem release/assinatura/updater do fork fechado; sem E2E em VM limpa.

## Documentação

- [`docs/REFERENCIA-COMPLETA.md`](docs/REFERENCIA-COMPLETA.md) — **documentação técnica completa (para ChatGPT gerar scripts)**
- [`docs/STATUS-HANDOFF.md`](docs/STATUS-HANDOFF.md) — resumo de estado/handoff
- [`docs/PLANO-BINARIO-COMPLETO.md`](docs/PLANO-BINARIO-COMPLETO.md)
- [`docs/SETUP.md`](docs/SETUP.md)
- [`docs/VALIDACAO.md`](docs/VALIDACAO.md)
- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)
- [`docs/MCP.md`](docs/MCP.md)
- [`docs/MCP-SISTEMA.md`](docs/MCP-SISTEMA.md)
- [`docs/VOICE.md`](docs/VOICE.md)
- [`docs/LOCAL-DEV.md`](docs/LOCAL-DEV.md)
- [`docs/MODULARIZACAO.md`](docs/MODULARIZACAO.md)
- [`docs/FORK-DECISOES.md`](docs/FORK-DECISOES.md)
