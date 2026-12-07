# Plano — Binário Completo Makai (Linux/Windows)

> Documento de execução. Objetivo: transformar o Makai em distribuição autossuficiente, com instalação/validação na primeira abertura, cobrindo MCPs, opencode2api, áudio/voz, temas, agentes, prompts, scripts e configuração padrão.  
> Escopo alvo: **Linux + Windows**. macOS fora de escopo por decisão prévia, salvo mudança explícita.

## Status real (atualizado)

### Concluído (base)
- **CLI/binário `makai`**: `packages/cli/script/build.ts` (`binary="makai"`). Build por target limpa só `dist/<target>`.
- **Bootstrap de primeira execução**: `packages/cli/src/bootstrap.ts` (manifest v6). Roda no startup do CLI (`packages/cli/src/index.ts`) antes do opencode2api.
- **Embed de assets por plataforma**: `build.ts` embute `manifest/inventory/mcp/catalog/unrestricted/opencode-defaults/scripts/mcp-bin/opencode2api` via `virtual:makai-bootstrap-assets`; bootstrap extrai para `~/.local/share/makai_coder/bootstrap-assets/<hash>/`.
- **Estado/progresso/lock**: `state/bootstrap.json`, `state/bootstrap-progress.json`, `state/install.lock`, `state/mcp/managed.json`.
- **opencode2api gerenciado**: `packages/cli/src/opencode2api.ts`. Instala/copia binário, gera `config.json` (listen/webui local/senha aleatória/server_key), inicia em background, grava `connection.json`/`status.json`/`provider-snippet.json`, tenta sincronizar `/v1/models` e fazer merge do provider `opencode2api` no config do usuário (JSON/JSONC best-effort). Desativar com `MAKAICODE_OPENCODE2API_DISABLE=1`.
- **Tema Makai**: `packages/ui/src/theme/themes/mytheme.json` (desktop bundle) + default `defaultTheme="mytheme"` no app; TUI já tinha `mytheme`; bootstrap copia tema/config defaults.
- **Onboarding gráfico (1ª execução)**: `packages/app/src/shell/makai-onboarding.tsx`, exibido no shell (`packages/app/src/shell/shell.tsx`) uma vez (`localStorage makai.welcome.v1`), com status do opencode2api/WebUI/modelos e comandos de diagnóstico.
- **Fallback de porta**: `packages/cli/src/server-process.ts` — se `--port` não explícito e a porta está em uso (`EADDRINUSE`), tenta `port+1..+20` e depois porta livre do SO, com aviso.
- **MCP catálogo/doctor**: catálogo em `packages/cli/assets/mcp/catalog.json`; comandos `makai mcp status/logs/doctor`; `doctor` reporta managed present/missing.
- **Áudio fallback**: `packages/tui/src/speech.ts` tenta players por OS (Linux: paplay/mpv/ffplay/aplay; Windows: ffplay/vlc/cvlc/PowerShell Media.SoundPlayer).
- **Artefatos entregues**: `/home/cas/Área de trabalho/makai` e `/home/cas/Área de trabalho/makai.exe` (overlay + payload), bundles full `makai-full-linux-x64/` e `makai-full-windows-x64/` com `components/` (ffmpeg + modelos whisper) e `assets/docs`.

### Pendente (bloqueia “100% pronto”)
- **UI de progresso do bootstrap no desktop/TUI** (barra por componente, retry, estado em tempo real consumindo `bootstrap-progress.json`/eventos). Hoje: onboarding simples + progresso/estado em arquivo.
- **Binários reais dos MCPs do fork** para todos os IDs: `fork-tools,makaicode-tools,electron-tools,system-tools,traducao,web-tools,computer,rea,gdb,linux,makai-forger-system,makai-forger-proton,makai-forger-download,forge-tools,wine-tools,ghidra`. Estão catalogados/paths portáteis, mas ausentes no repo/bundle.
- **Inventário completo com licença/URL/sha256/tamanho** para componentes pesados (VLC/Piper/TTS/modelos extras/MCP bins por OS/arch).
- **Configuração automática do provider opencode2api com consentimento/UX**: merge best-effort existe; falta fluxo explícito de confirmação e suporte robusto a JSONC complexo.
- **Portabilizar paths absolutos legados** em `.opencode/opencode.jsonc`/mcp-index para `${MAKAICODE_DATA_DIR}`/config gerenciada.
- **Branding user-facing completo** (textos/ids/scheme/updater onde compatível).
- **Updater/canal de release do fork** com checksums/assinatura.
- **E2E em VM limpa Linux/Windows** (1ª abertura, bootstrap, opencode2api, voz, MCPs).

## 1. Estado atual verificado (repo)

### Já existe
- **CLI compilada como `makai`**: `packages/cli/script/build.ts`.
- **Bootstrap**: `packages/cli/src/bootstrap.ts` + manifest/assets.
- **opencode2api**: `packages/cli/src/opencode2api.ts`.
- **Runtime MCP**: `packages/core/src/mcp/`.
- **Voz/TTS/STT base**: `packages/core/src/voice.ts`, `packages/server/src/handlers/voice.ts`, `packages/app/src/voice/*`, `script/install-audio-tools.ts`, `packages/tui/src/speech.ts`.
- **Temas**: `packages/ui/src/theme/themes/*.json` (inclui `mytheme.json`).
- **Onboarding**: `packages/app/src/shell/makai-onboarding.tsx`.
- **Docs**: `docs/*.md`.

### Não está pronto
- Payload completo “todos MCPs/deps/modelos” embutado para todos os alvos.
- UI de instalação/progresso em tempo real (desktop/TUI) com retry por componente.
- Auto-config provider opencode2api totalmente robusta/consentida.
- Wizard/healthcheck contínuo/restart policy completa do opencode2api.
- Empacotamento completo dos MCPs do fork com checksums/licenças.
- Branding completo e updater/canal do fork.

## 2. Definição de “pronto”

Uma release é considerada pronta quando:

1. Usuário baixa **um artefato por OS/arch** e abre o Makai.
2. Na primeira abertura, Makai detecta componentes ausentes, mostra progresso por componente, instala/configura o que falta, e registra estado.
3. opencode2api fica instalado, configurado, e inicia em segundo plano automaticamente (com opt-out).
4. MCPs empacotados ficam registrados, com estado visível (ativo/inativo/erro), e o agente consegue listar/usar os MCPs habilitados.
5. Áudio/voz tem fallback funcional por OS: captura, reprodução, STT/TTS conforme componentes instalados.
6. Temas, agentes, prompts, scripts e configs padrão do fork estão presentes após bootstrap.
7. Atualização do Makai atualiza componentes gerenciados de forma versionada e verificável.

## 3. Arquitetura alvo

### 3.1 Modelo de distribuição

**Bootstrap self-contained + payload gerenciado**:

- **Binário Makai**: app + bootstrap + assets embutidos por plataforma.
- **Payload embarcado**: manifesto, assets pequenos, scripts, temas, agentes, prompts, config templates, opencode2api por plataforma, metadados MCP.
- **Payload pesado opcional/baixável**: modelos STT/TTS grandes, runtimes pesados, binários MCP grandes, dependências opcionais. Baixar sob demanda com checksum.
- **Instalador de primeira execução**: extrai embarcado, verifica instalado, instala faltantes, valida, grava estado.

> Tamanho honesto: “tudo completo” pode passar de GBs (modelos/ffmpeg/runtime). O instalador deve mostrar tamanho por componente.

### 3.2 Layout em disco

Base Linux: `~/.local/share/makai_coder/` (ou `MAKAICODE_DATA_DIR`)  
Base Windows: `%LOCALAPPDATA%\MakaiCoder\` / equivalente pelo runtime

```text
<DATA_HOME>/
  bin/                      # binários gerenciados (opencode2api, helpers)
  bootstrap-assets/         # extração do archive embarcado por hash/versão
  components/               # payload instalado por componente/versão
  models/                   # modelos STT/TTS
  mcps/                     # servidores MCP gerenciados
  logs/
  state/
    bootstrap.json
    bootstrap-progress.json
    install.lock
    mcp/managed.json
  opencode2api/
    config.json
    connection.json
    provider-snippet.json
    status.json
    opencode2api.pid
    opencode2api.out.log
    opencode2api.err.log
```

Config: `MAKAICODE_CONFIG_DIR` / `OPENCODE_CONFIG_DIR` / XDG config.

## 4. Inventário de payload

`packages/cli/assets/inventory.json` deve conter por componente:

| Campo | Descrição |
|---|---|
| `id` | identificador estável |
| `kind` | `agent`, `prompt`, `script`, `theme`, `plugin`, `mcp`, `audio`, `runtime`, `provider` |
| `os`/`arch` | alvo |
| `source` | caminho no repo/build/release |
| `sha256` | checksum |
| `size` | bytes |
| `required` | default install |
| `dependsOn` | dependências |
| `installTo` | destino |
| `verify` | comando/check |
| `license` | arquivo/licença |

### 4.1 Componentes mínimos obrigatórios

- Unrestricted pack V2 (agents/commands/plugins) — vendorizado.
- Temas UI/TUI — inclui `mytheme`.
- Scripts do fork/wrappers.
- opencode2api Linux/Windows x64 — binário + config template + lifecycle.
- Catálogo MCP do fork — todos os MCPs declarados em `.opencode/*`, `mcp-bin/*`, config.
- Áudio base — ffmpeg/ffprobe ou fallback; player; captura; STT/TTS provider hooks.
- Metadados de branding/ícones/nome.

## 5. Primeira abertura — instalador/UX

### 5.1 Fluxo

1. `makai` inicia.
2. Bootstrap lê manifest/inventory embutidos.
3. Calcula estado instalado (`state/bootstrap.json`).
4. Se tudo ok, segue startup normal.
5. Se faltar componente obrigatório, instala/atualiza e registra progresso (`bootstrap-progress.json`).
6. Inicia opencode2api em background (best-effort) e sincroniza provider/models.
7. App desktop mostra onboarding de 1ª execução (status opencode2api/WebUI/modelos).

### 5.2 Implementação

- **Backend/serviço**: `packages/cli/src/bootstrap.ts` (evoluir para `packages/cli/src/bootstrap/*`):
  - `manifest.ts` — leitura/validação.
  - `inventory.ts` — componentes e dependências.
  - `state.ts` — lock, estado, versão.
  - `extract.ts` — archive embarcado.
  - `download.ts` — payload remoto com sha256.
  - `install.ts` — copiar, chmod, unzip/tar, templates.
  - `verify.ts` — smoke por componente.
  - `events.ts` — progresso para UI.
- **UI desktop/app**: onboarding existe; falta painel de progresso por componente com retry consumindo estado/eventos.
- **UI CLI/TUI**: fallback textual/progresso no terminal.
- **Lock**: `install.lock`.

### 5.3 Critérios

- Idempotente: rodar 2x não corrompe.
- Reentrante: falha no meio retoma.
- Verificável: checksum antes de ativar componente.
- Sem sobrescrever segredo do usuário: merge de config.

## 6. opencode2api

### 6.1 O que fazer

- Empacotar binários validados por OS/arch em assets/managed dir.
- Gerar config padrão segura:
  - `listen`: `127.0.0.1:8080` (ou porta livre configurável).
  - `webui`: habilitada local, senha aleatória.
  - `server_keys`: gerada.
- Lifecycle:
  - start no boot do Makai.
  - healthcheck HTTP (`/v1/models`).
  - logs em `<DATA_HOME>/opencode2api/`.
  - restart/backoff (pendente).
- Integração Makai:
  - criar/atualizar provider `opencode2api` (`@ai-sdk/openai-compatible`, `baseURL=http://127.0.0.1:8080/v1`) com merge best-effort.
  - sincronizar modelos de `/v1/models`.
  - expor status em UI/CLI: rodando, porta, webui, modelos, erro, logs.

### 6.2 Arquivos

- `packages/cli/src/opencode2api.ts`
- `packages/cli/assets/opencode2api/*`
- `docs/OPENCODE2API.md` (criar)

## 7. MCPs

### 7.1 Modelo

Separar **runtime MCP** de **servidores MCP**:

- Runtime MCP cliente: já no binário (`packages/core/src/mcp`).
- Servidores MCP: componentes instaláveis/gerenciados.

Tipos:
- `managed-stdio`: binário/script empacotado, Makai spawna.
- `managed-http`: serviço local (opencode2api, etc.).
- `external-stdio/http/sse`: configurado pelo usuário.

### 7.2 Inventário MCP

Para cada MCP do fork:
- id, nome, descrição, comando/url, env, OS/arch, deps, default enabled, healthcheck, licença, tamanho.
- fonte no repo (`mcp-bin/`, `.opencode/mcp-index.json`, config).

### 7.3 CLI/UI

Comandos existentes:
- `makai mcp status`
- `makai mcp logs`
- `makai mcp doctor`

Pendentes:
- `makai mcp install <id>`
- `makai mcp enable/disable <id>`

UI: lista com estado, erro, logs, botão instalar/habilitar.

## 8. Áudio / Voz / Mídia

### 8.1 Matriz

| Capacidade | Linux | Windows | Fallback |
|---|---|---|---|
| Reprodução áudio | `ffplay`, `paplay`, `aplay`, VLC | `ffplay`, VLC, Media.SoundPlayer/PowerShell | arquivo gerado + aviso |
| Captura/mic | PipeWire/Pulse/ALSA/ffmpeg | WinMM/MediaFoundation/ffmpeg | erro diagnóstico claro |
| STT | provider configurado/whisper/local | idem | desabilitado com status |
| TTS | provider configurado/piper/local | idem | desabilitado com status |
| Conversão | ffmpeg | ffmpeg | obrigatório para formatos |

### 8.2 O que fazer

- Empacotar ffmpeg/ffprobe por OS/arch (ou instalar via bootstrap verificado).
- Detectar players disponíveis e escolher por prioridade.
- STT/TTS: definir provider padrão local e provider remoto opcional.
- Modelo de voz: download sob demanda com tamanho/checksum visível.
- Validar permissões de microfone no desktop/webview.

## 9. Temas, agentes, prompts, scripts

- Copiar `packages/ui/src/theme/themes/*.json` e temas makai para payload/config gerenciada.
- Default desktop: `mytheme` (Makai). TUI: `mytheme`.
- Empacotar agentes/prompts/commands do fork (`.opencode/agents`, `commands`, `plugins`, scripts) em formato portátil.
- Remover paths absolutos de configs empacotadas; usar `${MAKAICODE_DATA_DIR}` / paths relativos.

## 10. Build e release

### 10.1 Build

- Manter targets Linux/Windows x64 (arm64 best-effort).
- Gerar por target:
  - binário `makai`/`makai.exe`
  - `assets/`
  - `components/`
  - `checksums.sha256`
  - manifesto de release (`release.json`)
- Script: `packages/cli/script/build.ts` + `packages/cli/script/bundle-release.ts`.

### 10.2 Release

- Publicar no release do fork (não upstream).
- Assinar/checksum.
- Updater do desktop/CLI deve apontar para o fork.

## 11. Fases de execução

### Fase A — Inventário e manifesto (bloqueante)
- [ ] Gerar `inventory.json` completo.
- [ ] Mapear todos MCPs/scripts/prompts/agentes/temas/áudio.
- [ ] Definir required/optional por OS/arch.

### Fase B — Bootstrap real
- [x] Refatorar `bootstrap.ts` em módulo.
- [x] Estado/progresso/lock.
- [x] Extração de assets embarcados.
- [x] Download+sha256 para componentes pesados.
- [x] Smoke checks.
- [x] UI CLI/TUI mínima.
- [ ] UI desktop de instalação/progresso/retry.

### Fase C — opencode2api
- [x] Lifecycle + config segura + logs.
- [x] Integração provider/config (best-effort).
- [x] Status CLI/doctor.
- [ ] Healthcheck contínuo/restart backoff.
- [ ] UI status/wizard completo.

### Fase D — MCPs
- [x] Catálogo inicial + doctor.
- [ ] Empacotar todos MCPs.
- [ ] Install/enable/disable/update.
- [ ] UI/CLI gestão completa.

### Fase E — Áudio
- [x] Fallback de reprodução por OS (TUI speech).
- [ ] Matriz captura/players/ffmpeg.
- [ ] STT/TTS/modelos.
- [ ] UI status de dispositivos/providers.

### Fase F — Branding/Release
- [ ] Auditoria de nomes/ids/user-facing.
- [x] `makai` binário.
- [ ] Checksums/assinatura/updater do fork.
- [ ] E2E VM limpa Linux/Windows.

## 12. Comandos de validação

```bash
# Build
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install

# Binário
./packages/cli/dist/cli-linux-x64/bin/makai --version
./packages/cli/dist/cli-linux-x64/bin/makai bootstrap status
./packages/cli/dist/cli-linux-x64/bin/makai doctor
./packages/cli/dist/cli-linux-x64/bin/makai mcp doctor

# Primeira execução (simulação)
MAKAICODE_DATA_DIR=/tmp/makai-test ./packages/cli/dist/cli-linux-x64/bin/makai bootstrap run --force
MAKAICODE_DATA_DIR=/tmp/makai-test ./packages/cli/dist/cli-linux-x64/bin/makai doctor
```

## 13. Riscos

- **Tamanho**: modelos/ffmpeg/MCPs incham muito; separar obrigatório vs opcional.
- **Licenças**: ffmpeg/VLC/modelos/MCPs precisam licença/redistribuição clara.
- **Segredos**: não embutir API keys; gerar senha local do opencode2api.
- **Compatibilidade**: manter nomes internos `opencode` onde quebraria runtime; mudar user-facing para Makai.
- **Windows**: paths, permissões, services, antivirus/SmartScreen.
- **Confiabilidade**: bootstrap parcial não pode deixar sistema quebrado; precisa rollback/retomada.

## 14. Próximo passo imediato

1. Fechar inventário real de todos MCPs do fork (binários/fontes/licenças).
2. Implementar UI desktop de progresso do bootstrap lendo `bootstrap-progress.json`.
3. Empacotar ffmpeg/modelos STT/TTS com checksums e validação.
4. Validar em VM limpa Linux/Windows: 1ª abertura, opencode2api rodando, provider/models visíveis, tema Makai aplicado, MCP doctor.
5. Gerar release com checksums/assinatura.
