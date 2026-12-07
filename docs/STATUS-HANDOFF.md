# STATUS / HANDOFF — Makai Coder (para GPT externo sem acesso ao PC)

Este documento resume o estado real do projeto para alguém que **não tem acesso à máquina** do usuário.

> Para documentação técnica detalhada (schemas, fluxos, layout em disco, comandos, tarefas para scripts), use também: `docs/REFERENCIA-COMPLETA.md`.

## 1) O que é este projeto

Fork do OpenCode chamado **Makai Coder** (monorepo Bun+Turbo). Objetivo: distribuição Linux/Windows autossuficiente, com bootstrap na 1ª execução, opencode2api local em background, MCPs/temas/agentes/prompts/scripts/áudio empacotados ou gerenciados.

- Repo: `/mnt/2a44842e-9b01-4278-9533-0cc8f2c5fd2a/Makai_coder` (snapshot local, **não é git repo** no momento)
- SO alvo: **Linux + Windows** (macOS fora de escopo)
- Artefatos entregues na máquina do usuário:
  - `/home/cas/Área de trabalho/makai` (Linux x64, ~2.1G, overlay)
  - `/home/cas/Área de trabalho/makai.exe` (Windows x64, ~2.3G, overlay)
  - bundles full: `/home/cas/Área de trabalho/makai-full-linux-x64/` e `/home/cas/Área de trabalho/makai-full-windows-x64/`

## 2) O que já funciona / foi implementado

### Build/binário
- CLI compilada como `makai` (`packages/cli/script/build.ts`, `binary="makai"`).
- Build por target limpa apenas `dist/<target>` (não `dist/` inteiro).
- Comando de build:
  - `OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install`
  - `OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install`

### Bootstrap (1ª execução)
- Código: `packages/cli/src/bootstrap.ts` (manifest v6).
- Chamado no startup em `packages/cli/src/index.ts` antes do opencode2api.
- Extrai assets embutidos para: `<DATA_HOME>/bootstrap-assets/<hash>/`.
- Instala componentes do manifest (config/script/mcp-bin/managed-service/download).
- Gera estado:
  - `<DATA_HOME>/state/bootstrap.json`
  - `<DATA_HOME>/state/bootstrap-progress.json`
  - `<DATA_HOME>/state/install.lock`
  - `<DATA_HOME>/state/mcp/managed.json`
- Baixa componentes `kind=download` com sha256 quando aplicável.
- FFmpeg no manifest: componente opcional (BtbN GPL build), URLs por OS/arch, sha256.

### Assets embutidos no binário
- Embed por plataforma via `virtual:makai-bootstrap-assets` em `build.ts`.
- Inclui: `manifest.json`, `inventory.json`, `mcp/catalog.json`, `unrestricted/*`, `opencode-defaults/*`, `scripts/*`, `mcp-bin/*`, `opencode2api/<platform>/`.
- Assets reais presentes no repo:
  - `packages/cli/assets/opencode2api/linux-x64/opencode2api`
  - `packages/cli/assets/opencode2api/windows-x64/opencode2api.exe`
  - `packages/cli/assets/mcp-bin/{aleph-mcp.sh,gf-mcp.sh,gsd-mcp.sh}`
  - `packages/cli/assets/scripts/*` (install-audio-tools, mcp-health/audit, local scripts)
  - `packages/cli/assets/opencode-defaults/*` (agents/commands/skills/themes/glossaries/mcp-index/opencode.jsonc template)
  - `packages/cli/assets/unrestricted/*`

### Manifest (real)
- `packages/cli/assets/manifest.json` version 6.
- Componentes:
  - `unrestricted` (agent-pack, enabled, required default)
  - `opencode-defaults` (config-pack)
  - `scripts` (script-pack)
  - `opencode2api` (managed-service, platforms linux-x64/windows-x64)
  - `ffmpeg` (audio-runtime, optional, download)

### opencode2api
- Código: `packages/cli/src/opencode2api.ts`.
- No startup (após bootstrap): localiza binário, cria config segura se faltar (`listen 127.0.0.1:8080`, webui local, senha aleatória, `server_keys`), sobe processo detached, grava logs/pid.
- Arquivos gerados em `<DATA_HOME>/opencode2api/`:
  - `config.json`, `connection.json`, `provider-snippet.json`, `status.json`, `opencode2api.pid`, logs `.out/.err`
- `connection.json` (0600) guarda `server_key` e, quando conhecida, `webui_password` + `webui_password_hash` (a senha em texto é invalidada quando o hash muda no WebUI).
- `makai opencode2api password` mostra o login do WebUI; `makai opencode2api password --set <nova>` troca a senha e reinicia o gateway.
- Sincroniza modelos via `GET /v1/models` e tenta mesclar provider `opencode2api` no config do usuário (`@ai-sdk/openai-compatible`, `baseURL http://127.0.0.1:8080/v1`). A lista do gateway substitui a anterior (modelos removidos upstream deixam de aparecer) e um modelo padrão inválido é corrigido.
- Merge de config: best-effort. Escreve JSON diretamente quando seguro; para JSONC tenta inserir bloco quando encontra `"provider": {}`/`"provider": {` simples; também grava `provider-snippet.json`.
- Desativar: `MAKAICODE_OPENCODE2API_DISABLE=1`.
- **Limitação importante**: modelos só aparecem se o opencode2api estiver rodando E tiver contas/modelos configurados no WebUI dele. Sem contas/modelos, `/v1/models` pode retornar vazio.

### Porta ocupada
- Código: `packages/cli/src/server-process.ts`.
- Se porta ocupada (`EADDRINUSE`) e `--port` NÃO foi explícito: tenta `port+1..+20` e depois porta livre do SO; loga aviso.
- Se `--port` foi explícito: mantém erro.

### Tema
- Desktop UI: `packages/ui/src/theme/themes/mytheme.json` (schema desktop) adicionado ao bundle; nome "Makai".
- App default: `packages/app/src/app.tsx` usa `defaultTheme="mytheme"` e título `Makai Coder`.
- TUI: já tinha `packages/tui/src/theme/assets/mytheme.json` e mapeamento.
- Bootstrap também copia `opencode-defaults/themes/mytheme.json` para config do usuário.
- **Caveat**: tema default novo só afeta instalação nova/sem tema salvo. Tema salvo no storage do app prevalece.

### Onboarding gráfico (1ª execução)
- `packages/app/src/shell/makai-onboarding.tsx` + wired em `packages/app/src/shell/shell.tsx`.
- Mostra status do opencode2api (probe `http://127.0.0.1:8080/v1/models`), link WebUI, credenciais do WebUI, checklist do bootstrap/gateway, caminho `connection.json`, comandos de diagnóstico.
- No desktop, permite definir a senha do WebUI ali mesmo (RPC `AppSetOpenCode2ApiPassword` → `makai opencode2api password --set`); no browser mostra o caminho do `connection.json`.
- Splash de primeira abertura: gradiente azul/roxo com checklist de componentes do bootstrap, binário/config/conexão do gateway e gateway respondendo.
- Aparece 1x por `localStorage` key `makai.welcome.v1` (para reexibir: `localStorage.removeItem("makai.welcome.v1")`).
- É no **app desktop/web (Solid shell)**, não no TUI.
- **Não é um wizard completo de configuração** (não configura contas do opencode2api automaticamente).

### MCP
- Runtime MCP cliente: `packages/core/src/mcp/` (no binário).
- Catálogo: `packages/cli/assets/mcp/catalog.json` (20 entradas).
- `makai mcp doctor` reporta managed present/missing.
- Estado gerado: `<DATA_HOME>/state/mcp/managed.json`.

IDs no catálogo (20): `opencode2api, fork-tools, makaicode-tools, electron-tools, ghidra, system-tools, traducao, web-tools, rea, aleph, gsd, computer, gdb, linux, gf-tools, wine-tools, makai-forger-system, makai-forger-proton, makai-forger-download, forge-tools`.

### Áudio
- Fallback de playback TUI por OS em `packages/tui/src/speech.ts` (Linux: paplay/mpv/ffplay/aplay; Windows: ffplay/vlc/cvlc/PowerShell SoundPlayer).
- `makai audio doctor` existe.
- Modelos whisper no bundle full (ggml-small/medium) e ffmpeg components no bundle full.

### Comandos CLI úteis
- `makai --version`
- `makai bootstrap status|run --force`
- `makai doctor`
- `makai mcp status|logs|doctor`
- `makai audio doctor`

## 3) O que NÃO está pronto (importante)

1. **MCPs “todos empacotados” = NÃO**. Só opencode2api tem binário real embutido. `aleph/gsd/gf-tools` têm wrappers em `mcp-bin`, mas dependem de binários/instalação real. Os demais MCPs do catálogo ficam `missing` até artefato real ser instalado em `<DATA_HOME>/mcps/<id>/bin/...`.
2. **UI de progresso do bootstrap em tempo real** (barra por componente/retry) não existe; só onboarding simples + arquivos de estado/progresso.
3. **Modelos opencode2api não aparecem automaticamente** se o serviço não tiver contas/modelos configurados. O makai só sincroniza o que `/v1/models` retorna.
4. **Merge de provider em JSONC complexo** é best-effort (não garante todos os formatos). Também não há consentimento UX.
5. **`.opencode/opencode.jsonc` do repo** ainda tem paths absolutos legados (`/home/cas/...`) — precisa portabilização para `${MAKAICODE_DATA_DIR}`/paths gerenciados.
6. **Inventário completo** (URLs+sha256+licenças+tamanhos) para todos componentes pesados não fechado.
7. **Updater/canal de release/checksums/assinatura do fork** não fechado.
8. **Validação E2E em VM limpa Linux/Windows** não executada neste ambiente.
9. **Tema “todos transparentes”** reportado pelo usuário: pode ser tema salvo antigo/transparente no storage local; default novo é Makai sólido. Precisa validar no ambiente real.

## 4) Como validar (comandos)

```bash
# build
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install

# smoke binário
./packages/cli/dist/cli-linux-x64/bin/makai --version
./packages/cli/dist/cli-linux-x64/bin/makai doctor
./packages/cli/dist/cli-linux-x64/bin/makai mcp doctor

# bootstrap limpo
MAKAICODE_DATA_DIR=/tmp/makai-test XDG_CONFIG_HOME=/tmp/makai-test-config ./packages/cli/dist/cli-linux-x64/bin/makai bootstrap run --force
MAKAICODE_DATA_DIR=/tmp/makai-test ./packages/cli/dist/cli-linux-x64/bin/makai bootstrap status

# porta ocupada (sem --port deve fallback)
# terminal 1: ocupar porta 4096 (ou a porta default usada)
# terminal 2: rodar makai e observar log "[makai] port ... in use, using ..."
```

## 5) Arquivos-chave para editar

- `packages/cli/src/bootstrap.ts` — bootstrap/manifest/install/state/progress/mcp managed config
- `packages/cli/src/opencode2api.ts` — lifecycle opencode2api + provider/model sync
- `packages/cli/src/server-process.ts` — seleção/fallback de porta
- `packages/cli/src/index.ts` — wiring startup
- `packages/cli/src/commands/commands.ts` — comandos bootstrap/audio/mcp/doctor
- `packages/cli/assets/manifest.json` — componentes embutidos
- `packages/cli/assets/mcp/catalog.json` — catálogo MCP
- `packages/cli/script/build.ts` — build/embed/copy assets
- `packages/app/src/shell/makai-onboarding.tsx` — onboarding gráfico
- `packages/app/src/shell/shell.tsx` — trigger onboarding
- `packages/ui/src/theme/themes/mytheme.json` — tema desktop Makai
- `packages/app/src/app.tsx` — defaultTheme/title
- `packages/tui/src/speech.ts` — playback fallback
- `docs/PLANO-BINARIO-COMPLETO.md` — plano/pendências

## 6) Resumo honesto (o que um GPT externo precisa saber)

- **Binário makai existe e foi rebuildado/reempacotado** (Linux/Windows).
- **opencode2api está embutido e sobe em background**; config local é gerada.
- **Modelos do opencode2api não aparecem por mágica**: dependem de contas/modelos configurados no WebUI do opencode2api e do endpoint `/v1/models` retornar lista.
- **Onboarding gráfico existe** (desktop/web shell), mas é simples (não wizard completo).
- **Tema Makai existe e é default para novas sessões sem tema salvo**. Se o usuário já tinha tema salvo/transparente, precisa selecionar Makai manualmente.
- **Todos os MCPs do fork não estão empacotados com binário real**; catálogo/doctor/managed.json existem.
- **Falta fechar**: empacotar MCPs reais, UI de progresso real do bootstrap, merge JSONC robusto/consentido, inventário completo, release/assinatura, E2E VM limpa.

## 7) Problemas relatados pelo usuário e diagnóstico

- **"Todos os temas transparentes"**: causa provável = tema salvo anteriormente no app (storage) ou tema selecionado sem fundo sólido; corrigido adicionando `mytheme` sólido no bundle desktop e default `mytheme`. Ação: selecionar Makai / limpar tema salvo.
- **"Não tem modelos do opencode2api"**: provider é mesclado e modelos são buscados de `/v1/models`; se não houver contas/modelos configurados no opencode2api, lista fica vazia. Ação: abrir WebUI do opencode2api, configurar contas/modelos, reiniciar makai.
- **"Não vi tela inicial / não pediu config opencode2api"**: onboarding gráfico simples foi criado (1ª abertura). Não há wizard completo de credenciais opencode2api. Ação: abrir pelo binário novo; se já viu antes, limpar `makai.welcome.v1`.
- **"Binário atualizou mesmo?"**: os artefatos em `/home/cas/Área de trabalho/` foram reempacotados após rebuild. Confirmar por timestamp/`--version` e reiniciar app antigo.
