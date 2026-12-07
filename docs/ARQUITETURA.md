# Arquitetura — Makai Coder

## Visão geral

Makai Coder é um fork do OpenCode organizado como monorepo **Bun + Turbo**.

## Mapa de pacotes

| Área | Pacote(s) | Responsabilidade |
|---|---|---|
| Núcleo | `packages/core` | Sessão, config, providers/modelos, MCP, voz, integrações, estado |
| Servidor/API | `packages/server` | Endpoints HTTP/API, handlers, wiring de serviços |
| CLI | `packages/cli` | Entrada CLI, comandos, bootstrap, opencode2api lifecycle, build |
| App web/UI | `packages/app` | UI web compartilhada, rotas, runtime, voz, onboarding |
| Desktop | `packages/desktop` | Shell Electron, packaging, IPC, integração nativa |
| TUI | `packages/tui` | Interface terminal |
| SDK/Plugin | `packages/sdk`, `packages/plugin`, `packages/plugin-browser` | Extensibilidade e clientes |
| UI compartilhada | `packages/ui`, `packages/session-ui` | Componentes e primitives de UI, temas |
| Utilitários | `packages/util`, `packages/schema`, `packages/protocol` | Tipos, schemas, helpers |
| Outros | `packages/gui-plugins`, `packages/codemode`, `packages/data*`, etc. | Features/domínios específicos |

## Fluxos principais

### Bootstrap (1ª execução)
- **CLI**: `packages/cli/src/bootstrap.ts` lê `assets/manifest.json`, extrai assets embutidos, instala componentes, grava estado/progresso/lock e gera `state/mcp/managed.json`.
- **Startup**: `packages/cli/src/index.ts` executa bootstrap antes de comandos e depois dispara `ensureOpenCode2ApiBackground()`.

### opencode2api
- **CLI**: `packages/cli/src/opencode2api.ts` localiza binário, garante config segura, sobe processo detached, grava connection/status/provider snippet e tenta mesclar provider/modelos no config do usuário.
- **Dados**: `<DATA_HOME>/opencode2api/*`.

### MCP
- **Core**: `packages/core/src/mcp/` — client, connection, pool, oauth, stdio, socket-client, event-stream, instructions.
- **Catálogo/estado**: `packages/cli/assets/mcp/catalog.json` + `state/mcp/managed.json`.
- **Diagnóstico**: `makai mcp status/logs/doctor`.

### Voz (experimental)
- **Core**: `packages/core/src/voice.ts`.
- **Server**: `packages/server/src/handlers/voice.ts` — `/api/experimental/voice/*`.
- **App**: `packages/app/src/voice/` — captura mic, WebRTC/transport, UI.
- **TUI**: `packages/tui/src/speech.ts` e `packages/tui/src/transcribe.ts`.

### Desktop/App onboarding e tema
- **Onboarding**: `packages/app/src/shell/makai-onboarding.tsx` mostrado por `packages/app/src/shell/shell.tsx`.
- **Tema**: `packages/ui/src/theme/themes/mytheme.json`; default app `mytheme`.

## Fronteiras recomendadas

- `core`: regra de negócio e serviços; sem depender de UI concreta.
- `server`: adaptação HTTP/API; sem lógica de UI.
- `app/desktop/tui`: apresentação e integração de plataforma.
- `cli`: bootstrap/serviços locais/empacotamento.
- `sdk/plugin`: contratos públicos/extensibilidade.

## Estado atual (fork)

- Base monorepo modular.
- Bootstrap/opencode2api/onboarding/tema default implementados em nível inicial.
- Pendências principais: empacotamento real de todos MCPs, UI de progresso detalhado, merge de config robusto/consentido, updater/release do fork, validação E2E VM limpa.
