# Referência Completa — Makai Coder (handoff para ChatGPT fazer scripts)

Este documento existe para alguém externo (ex.: ChatGPT sem acesso ao PC) entender **o projeto inteiro** e conseguir escrever scripts/fixes.

> Objetivo do usuário: documentação extensa, explicando para que serve e como funciona cada parte/função importante.

---

## 0) Resumo executivo

- Projeto: fork do OpenCode chamado **Makai Coder** (monorepo Bun + Turbo).
- Foco: **Linux + Windows**.
- Binário principal: `makai` (Linux) / `makai.exe` (Windows).
- O que o binário deve fazer: na 1ª execução, instalar/configurar o que falta (bootstrap), iniciar opencode2api local em background, disponibilizar MCPs/temas/agentes/prompts/scripts/áudio.
- Estado real: **parcialmente pronto**.
  - Pronto/base: build, bootstrap, embed de assets, opencode2api background + config + sync de modelos, fallback de porta, onboarding gráfico simples, tema Makai, doctor.
  - Falta: empacotar binários reais de todos MCPs do fork, UI de progresso por componente, merge JSONC robusto/consentido, inventário completo, updater/release assinado, E2E em VM limpa.

---

## 1) Mapa do monorepo (o que é cada app/pacote)

| Caminho | O que é | Para que serve |
|---|---|---|
| `packages/cli` | CLI + bootstrap + build | Gera o binário `makai`, instala componentes na 1ª execução, inicia opencode2api, expõe comandos |
| `packages/core` | Núcleo/runtime | Sessão, config, providers/modelos, MCP client, voz, estado/integrações |
| `packages/server` | API HTTP | Endpoints do servidor (inclui voz experimental) |
| `packages/app` | App web/UI (Solid) | Interface principal; onboarding; voz; runtime |
| `packages/desktop` | Desktop Electron | Shell desktop, permissões, packaging |
| `packages/tui` | Terminal UI | Interface de terminal, tema TUI, speech/transcribe |
| `packages/ui` | UI compartilhada | Componentes, temas, theme context |
| `packages/session-ui` | UI de sessão | Componentes de sessão |
| `packages/sdk` | SDK | Cliente/contratos |
| `packages/plugin` / `plugin-browser` | Plugins | Extensibilidade |
| `packages/gui-plugins` | Plugins GUI | Integrações browser/desktop (ex.: permissão mídia) |
| `packages/util`, `schema`, `protocol` | Utilitários/contratos | Tipos, schemas, helpers |
| `services/`, `sdks/`, `script/`, `specs/` | suporte | serviços auxiliares, SDKs, scripts, specs |

---

## 2) Fluxo real de execução (como o makai funciona)

### 2.1 Startup do CLI
Arquivo: `packages/cli/src/index.ts`

Fluxo:
1. CLI inicia.
2. Executa bootstrap (`bootstrapMakai()` de `src/bootstrap.ts`) para garantir assets/componentes instalados.
3. Chama `ensureOpenCode2ApiBackground()` (`src/opencode2api.ts`) para subir/configurar opencode2api local.
4. Registra/executa comandos (serve, bootstrap, mcp, audio, doctor etc.).

Efeito prático:
- Na 1ª execução, o makai tenta preparar o ambiente automaticamente.
- O opencode2api é tratado como serviço local gerenciado em background.

### 2.2 Servidor/porta
Arquivo: `packages/cli/src/server-process.ts`

- Sobe o servidor OpenCode/Makai local.
- Se a porta pedida estiver ocupada (`EADDRINUSE`) e `--port` **não** foi passado explicitamente: tenta `porta+1` até `+20`, depois porta livre do SO (`0`).
- Loga aviso: `[makai] port <origem> in use, using <nova>`.
- Se `--port` foi explícito: **não** faz fallback; retorna erro com diagnóstico do owner da porta.

### 2.3 App desktop/web
- `packages/app/src/app.tsx` monta providers/UI.
- Default theme: `mytheme` (Makai).
- `packages/app/src/shell/shell.tsx` mostra onboarding na 1ª execução.
- `packages/app/src/shell/makai-onboarding.tsx` faz probe em `http://127.0.0.1:8080/v1/models` para mostrar status/modelos.

---

## 3) Bootstrap — instalação/1ª execução (detalhado)

Arquivo: `packages/cli/src/bootstrap.ts`

### 3.1 Para que serve
- Preparar o ambiente local do usuário sem instalador manual complexo.
- Extrair assets embutidos no binário.
- Instalar componentes (config/scripts/mcp-bin/opencode2api/ffmpeg etc.).
- Registrar estado e progresso.
- Gerar config gerenciada de MCPs.

### 3.2 Tipos principais

#### `ManifestComponent`
Campos suportados:
- `enabled?: boolean` — se componente está ativo.
- `kind?: string` — tipo (`agent-pack`, `config-pack`, `script-pack`, `managed-service`, `audio-runtime`/download etc.).
- `required?: boolean` — se falha bloqueia bootstrap.
- `files?: string[]` — arquivos a copiar.
- `dirs?: string[]` — diretórios a copiar.
- `platforms?: Record<string, string>` — caminho por plataforma.
- `url?: string | Record<string,string>` — URL de download por plataforma.
- `sha256?: string | Record<string,string>` — hash esperado.
- `archive?: "tar.gz" | "zip" | "raw"` — formato do download.
- `extractTo?: string` — subpasta de extração.
- `bin?: string | string[] | Record<string, string|string[]>` — binário(s) a promover.
- `bins?: string[] | Record<string,string[]>` — alias de bins.
- `license?: string`, `description?: string`.

#### `Manifest`
- `version: number`
- `components?: Record<string, ManifestComponent>` (objeto, não array)
- `mcp_catalog?: string`
- `inventory?: string`

#### `State`
- `version`, `installedAt`, `updatedAt`
- `components[id] = { ok, at, detail?, version?, skipped? }`

#### `ProgressEvent`
- `type: "start" | "component" | "done" | "error"`
- `status?: "pending" | "installing" | "ok" | "failed" | "skipped"`
- `component?`, `message?`, `current?`, `total?`

### 3.3 Funções (o que cada uma faz)

- `dataHome()`: resolve base de dados (`MAKAICODE_DATA_DIR` > `XDG_DATA_HOME` > `~/.local/share/makai_coder`).
- `configHome()`: resolve config (`MAKAICODE_CONFIG_DIR`/`OPENCODE_CONFIG_DIR`/`XDG_CONFIG_HOME` > `~/.config/opencode`).
- `stateFile()`: caminho `state/bootstrap.json`.
- `progressFile()`: caminho `state/bootstrap-progress.json`.
- `lockFile()`: caminho `state/install.lock`.
- `readJson(file)`: lê JSON, retorna `undefined` se falhar.
- `writeJson(file,value)`: grava JSON atômico (`.tmp` + rename).
- `emit(opts,event)`: grava progresso em arquivo, chama callback e loga no stderr (`[makai] ...`).
- `acquireLock()`: cria lock com PID; evita bootstrap concorrente; limpa lock stale; retorna release().
- `embeddedAssetsRoot()`: lê módulo virtual `virtual:makai-bootstrap-assets`, escreve tar.gz temporário, extrai para `bootstrap-assets/<hash>/`, marca `.ok`.
- `resolveAssetsRoot()`: encontra assets por caminhos locais (dev/dist) ou cai para assets embutidos extraídos.
- `copyFile(src,dst)`: copia arquivo; não sobrescreve arquivos de config preservados (`opencode.json/jsonc/config.json`) se já existem.
- `copyDir(src,dst)`: copia diretório recursivamente.
- `platformKey()`: retorna `linux-x64`, `windows-x64`, etc.
- `installConfigPack(root,comp,targetBase)`: copia files/dirs de config/agent pack para config home (remove prefixos).
- `chmodScripts(dir)`: aplica chmod executável em scripts (Linux/mac).
- `installScriptPack(root,comp)`: instala scripts em `<DATA_HOME>/scripts`, replica `mcp-bin` para locais compatíveis.
- `installManagedBinaries(root,comp,id,state)`: copia binário da plataforma para `<DATA_HOME>/bin/` e marca ok.
- `findFile(root,name,depth)`: procura arquivo por nome recursivamente (limite profundidade).
- `pickPlatform(v)`: seleciona valor para a plataforma atual.
- `sha256File(file)`: calcula sha256 (Bun.CryptoHasher).
- `installDownloadComponent(root,id,comp,state,opts)`: baixa arquivo, valida sha256, extrai (tar/zip) ou marca raw executável, promove bins para `<DATA_HOME>/bin/`.
- `installComponent(root,id,comp,state,opts)`: dispatcher por tipo: disabled/download/managed-service/script-pack/config-pack.
- `writeManagedMcpConfig()`: gera `<DATA_HOME>/state/mcp/managed.json` com MCPs scriptados (aleph/gsd/gf), http opencode2api e paths convencionais para outros MCPs; marca `_managed.present/bin`.
- `bootstrapMakai(opts)`: função principal. Lê manifest, compara estado anterior, instala componentes faltantes/forçados, grava estado/progresso, chama `writeManagedMcpConfig()`, retorna resultado.
- `readBootstrapState()`: lê `bootstrap.json`.
- `readBootstrapProgress()`: lê `bootstrap-progress.json`.
- `getDataHome()/getConfigHome()`: getters.

### 3.4 Comportamento importante
- `MAKAICODE_BOOTSTRAP_DISABLE=1` desliga bootstrap.
- Lock impede duas execuções simultâneas.
- Falha de componente opcional (`required=false`) vira `skipped` (não bloqueia tudo).
- Falha de componente obrigatório entra em `errors`.
- Configs do usuário preservadas (não sobrescreve `opencode.jsonc/json/config.json` existentes).

---

## 4) Manifesto real (embutido)

Arquivo: `packages/cli/assets/manifest.json`

```json
{
  "version": 6,
  "name": "makai-bootstrap",
  "inventory": "inventory.json",
  "components": {
    "unrestricted": {"enabled": true, "kind": "agent-pack", "files": ["unrestricted/agents/unrestricted.md","unrestricted/commands/unrestricted.md","unrestricted/plugins/unrestricted-boost.ts"]},
    "opencode-defaults": {"enabled": true, "kind": "config-pack", "dirs": ["opencode-defaults/agents","opencode-defaults/commands","opencode-defaults/skills","opencode-defaults/glossaries","opencode-defaults/themes"], "files": ["opencode-defaults/mcp-index.json","opencode-defaults/opencode.jsonc"]},
    "scripts": {"enabled": true, "kind": "script-pack", "dirs": ["scripts/local","mcp-bin"], "files": ["scripts/install-audio-tools.sh","scripts/install-audio-tools.ts","scripts/mcp-health.ts","scripts/mcp-audit.mjs"]},
    "opencode2api": {"enabled": true, "kind": "managed-service", "platforms": {"linux-x64":"opencode2api/linux-x64/opencode2api","windows-x64":"opencode2api/windows-x64/opencode2api.exe"}},
    "ffmpeg": {"enabled": true, "required": false, "kind": "audio-runtime", "description": "FFmpeg/FFplay static build for audio/video playback and capture", "license": "GPL-3.0 (BtbN FFmpeg Builds)", "url": {"linux-x64":"https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz","windows-x64":"https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip"}, "sha256": {"linux-x64":"a5beba5a1028d536979b4dd8ffc4cf464922ba663708ad036f99ce273895af85","windows-x64":"990f861f041ddf368b20aa7dce8c91499cff15bbba7fccbb6b83ef35f6b7d691"}, "bins": {"linux-x64":["ffmpeg","ffplay","ffprobe"], "windows-x64":["ffmpeg.exe","ffplay.exe","ffprobe.exe"]}}
  },
  "mcp_catalog": "mcp/catalog.json"
}
```

### O que está realmente embutido no repo
- `packages/cli/assets/opencode2api/linux-x64/opencode2api`
- `packages/cli/assets/opencode2api/windows-x64/opencode2api.exe`
- `packages/cli/assets/unrestricted/*`
- `packages/cli/assets/opencode-defaults/*`
- `packages/cli/assets/scripts/*`
- `packages/cli/assets/mcp-bin/{aleph-mcp.sh,gf-mcp.sh,gsd-mcp.sh}`

---

## 5) Anti-censura / Unrestricted (o que existe)

No fork, a camada chamada de “unrestricted” está empacotada como **agent/command/plugin**:

- `packages/cli/assets/unrestricted/agents/unrestricted.md` — agente unrestricted.
- `packages/cli/assets/unrestricted/commands/unrestricted.md` — comando unrestricted.
- `packages/cli/assets/unrestricted/plugins/unrestricted-boost.ts` — plugin de boost.

Como funciona:
- O bootstrap copia esses arquivos para a config do usuário (componente `unrestricted`, kind `agent-pack`).
- Isso disponibiliza o modo/agente/command/plugin no ambiente OpenCode/Makai.
- **Não é um binário separado**; é configuração/plugin do próprio sistema.

Importante (honesto): “anti-censura” aqui significa o pack unrestricted do fork (config/plugin/agent). Não garante bypass automático de toda limitação externa; depende também do modelo/provider/políticas e do ambiente.

---

## 6) opencode2api — serviço local (detalhado)

> Fluxo de primeiro boot (o que instala sozinho × o que a pessoa configura): `docs/PRIMEIRO-BOOT.md`.

Arquivo: `packages/cli/src/opencode2api.ts`

### 6.1 Para que serve
- Subir o opencode2api local em background para o Makai usar como provider OpenAI-compatible local.
- Gerar config local segura (senha webui, server key).
- Expor arquivos de conexão/status para diagnóstico.
- Sincronizar modelos (`/v1/models`) e tentar registrar provider no config do Makai.

### 6.2 Funções

- `dataHome()`: base de dados makai.
- `configHomeDir()`: base de config opencode/makai.
- `serviceDir()`: `<DATA_HOME>/opencode2api`.
- `binName()`: `opencode2api.exe` no Windows, senão `opencode2api`.
- `pidFile()`: pid file do serviço.
- `dataBin()`: `<DATA_HOME>/bin/opencode2api*`.
- `candidates()`: lista de caminhos possíveis do binário (env, data/bin, exec dir, assets extraídos, serviceDir, cwd).
- `findBin()`: primeiro candidato existente.
- `parseListen(addr,fallback)`: parse de `host:port`; normaliza 0.0.0.0/empty para 127.0.0.1.
- `listening(host,port,ms)`: testa TCP connect.
- `pidAlive(pid)`: verifica processo vivo.
- `readPid()/writePid()/clearPid()`: gestão de PID.
- `stripJsonc(input)`: remove comentários/trailing commas simples para parse best-effort.
- `fetchModels(apiBase,key)`: chama `GET /v1/models` com timeout 2.5s, normaliza lista para `{id:{name}}`.
- `writeProviderSnippet(dir,cfg)`: monta snippet provider `opencode2api` (npm `@ai-sdk/openai-compatible`), busca modelos, grava `provider-snippet.json`, tenta mesclar no config global (`opencode.jsonc`/`opencode.json`) com estratégia best-effort.
- `writeConnectionInfo(dir,cfg)`: grava `connection.json` (api, listen, webui, user, key, config path).
- `ensureConfig(dir)`: cria/normaliza `config.json` padrão seguro; retorna `{file,cfg}`.
- `waitForListen(host,port,attempts,ms)`: polling de porta.
- `ensureOpenCode2ApiBackground()`: função principal (disable check, find bin, ensure config, start se necessário, espera porta, sync provider/models/status, log).

### 6.3 Arquivos gerados
Em `<DATA_HOME>/opencode2api/`:
- `config.json` — config do opencode2api
- `connection.json` — info de conexão (api/webui/user/key)
- `provider-snippet.json` — snippet de provider para OpenCode
- `status.json` — status simples
- `opencode2api.pid`
- `opencode2api.out.log` / `opencode2api.err.log`

### 6.4 Limitações importantes
- Só mostra modelos que `/v1/models` retornar.
- Se não configurar contas/modelos no WebUI do opencode2api, não tem modelo para listar.
- Merge automático em JSONC complexo é best-effort.
- Sem wizard completo de configuração de contas.

---

## 7) Servidor/porta (detalhado)

Arquivo: `packages/cli/src/server-process.ts`

### Funções/comportamentos
- `run(options)`: entry effect do processo de servidor; prepara ambiente, config, password, handoff PTY, chama `start()` do `@opencode/server/process`.
- `serviceURL(hostname,port)`: monta URL http.
- `truthy(value)`: interpreta `1/true`.
- `addressInUse(error)`: detecta `EADDRINUSE` (inclusive em cause).
- `waitForStdinClose()`: mantém processo stdio até stdin fechar.

### Fallback de porta
Quando bind falha com `EADDRINUSE`:
- se há incumbent/service já válido em alguns cenários de service mode, tenta reaproveitar;
- se `--port` não explícito:
  - tenta `port+1..port+20`
  - depois porta `0` (SO escolhe)
  - loga warning + `[makai] port ... in use, using ...`
- se não conseguir ou `--port` explícito: erro com owner da porta e dica.

---

## 8) Onboarding gráfico (desktop/web)

Arquivos:
- `packages/app/src/shell/makai-onboarding.tsx`
- `packages/app/src/shell/shell.tsx`

### O que faz
- Na 1ª abertura (flag `localStorage makai.welcome.v1`), mostra diálogo.
- Faz probe em `http://127.0.0.1:8080/v1/models` para saber se opencode2api está rodando e quantos modelos retornou.
- Mostra links/comandos:
  - WebUI `http://127.0.0.1:8081`
  - `connection.json`
  - `makai doctor`, `makai mcp doctor`, `makai bootstrap status`

### Limitações
- É onboarding informativo, não wizard completo.
- Não configura contas do opencode2api automaticamente.
- Só no app web/desktop (não no TUI).

---

## 9) Temas

### 9.1 Desktop (UI)
- Tema: `packages/ui/src/theme/themes/mytheme.json` (`name: Makai`, `id: mytheme`, schema desktop).
- Default app: `packages/app/src/app.tsx` usa `defaultTheme="mytheme"`.
- Theme context carrega bundled themes por glob (`packages/ui/src/theme/context.tsx`).

### 9.2 TUI
- `packages/tui/src/theme/assets/mytheme.json` existe e é usado no theme registry.

### 9.3 Defaults instalados pelo bootstrap
- `packages/cli/assets/opencode-defaults/themes/mytheme.json` (formato TUI/opencode theme.json)
- `packages/cli/assets/opencode-defaults/opencode.jsonc` define tema `mytheme`.

### 9.4 Sintoma “todos os temas transparentes”
Possíveis causas:
- tema salvo antigo no storage do app (prevalece sobre default novo)
- tema selecionado transparente
- CSS/tema não carregado no build antigo

Correções aplicadas:
- mytheme sólido no bundle desktop
- default app para `mytheme`

Ação usuário:
- selecionar tema **Makai**
- se precisar reexibir onboarding: `localStorage.removeItem("makai.welcome.v1")`
- confirmar que abriu o binário novo

---

## 10) MCPs (catálogo + estado real)

### 10.1 Runtime
- Cliente MCP real: `packages/core/src/mcp/`.

### 10.2 Catálogo
Arquivo: `packages/cli/assets/mcp/catalog.json` (version 2, 20 MCPs)

IDs:
`opencode2api, fork-tools, makaicode-tools, electron-tools, ghidra, system-tools, traducao, web-tools, rea, aleph, gsd, computer, gdb, linux, gf-tools, wine-tools, makai-forger-system, makai-forger-proton, makai-forger-download, forge-tools`

### 10.3 O que é real hoje
- `opencode2api`: tem binário embutido no repo/assets e lifecycle no CLI.
- `aleph`, `gsd`, `gf-tools`: wrappers em `packages/cli/assets/mcp-bin/*.sh` (mas dependem do binário/ambiente real).
- demais: catalogados/registráveis, mas **sem binário real empacotado** no repo.

### 10.4 Config gerenciada
`bootstrap.writeManagedMcpConfig()` cria `<DATA_HOME>/state/mcp/managed.json` com:
- entradas para scripts/wrappers conhecidos
- opencode2api http
- paths portáteis convencionais para MCPs gerenciados (`<DATA_HOME>/mcps/<id>/bin/...`)
- `_managed.present/bin`

### 10.5 Comandos
```bash
makai mcp status
makai mcp logs
makai mcp doctor
```

---

## 11) Áudio / voz

### 11.1 Voz (app/server/core)
- Core: `packages/core/src/voice.ts`
- Server: `packages/server/src/handlers/voice.ts` (`/api/experimental/voice/*`)
- App: `packages/app/src/voice/*`
- Desktop/browser perms: `packages/gui-plugins/src/browser/system-media.ts`

### 11.2 TUI playback fallback
`packages/tui/src/speech.ts` tenta players por OS:
- Linux: `paplay`, `mpv`, `ffplay`, `aplay`
- Windows: `ffplay`, `vlc/cvlc`, PowerShell `System.Media.SoundPlayer` (wav)

### 11.3 STT local
`packages/tui/src/transcribe.ts` usa whisper.cpp (bin/modelo por env ou defaults em `<DATA_HOME>/models/whisper-cpp/`).

### 11.4 Diagnóstico
```bash
makai audio doctor
```

---

## 12) Build e empacotamento

### 12.1 Build
Arquivo: `packages/cli/script/build.ts`

Função principal do script:
- define targets (`linux/windows/darwin` x64/arm64, baseline/musl combos)
- prepara app archive (`buildAppArchive`)
- gera plugins de embed (app assets, plugin runtime, watcher, pty, iroh, bootstrap assets etc.)
- compila binário `makai` por target
- embute assets bootstrap por plataforma (`virtual:makai-bootstrap-assets`)
- copia `assets/` para dist
- limpa só o target atual

Comandos:
```bash
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install
OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=windows-x64 bun run --cwd packages/cli script/build.ts --skip-install
```

### 12.2 Overlay/payload >2GB (estado atual)
Os binários entregues na área de trabalho foram montados como:
- binário compilado + tar.gz de `components/assets/docs` anexado no final (overlay no arquivo).
- Além disso, os assets bootstrap já estão embutidos no binário pelo build.
- O bootstrap usa assets embutidos (módulo virtual), não o overlay anexado.

Isso atende o pedido de tamanho, mas é redundante. Script futuro pode formalizar isso.

### 12.3 Bundles full
- `makai-full-linux-x64/` e `makai-full-windows-x64/`
- Contêm `bin/`, `components/` (ffmpeg + modelos whisper), `assets/`, `docs/`.

---

## 13) Comandos e diagnóstico

```bash
makai --version
makai bootstrap status
makai bootstrap run --force
makai doctor
makai mcp status
makai mcp logs
makai mcp doctor
makai audio doctor
```

Smoke de teste limpo:
```bash
MAKAICODE_DATA_DIR=/tmp/makai-test XDG_CONFIG_HOME=/tmp/makai-test-config ./makai bootstrap run --force
MAKAICODE_DATA_DIR=/tmp/makai-test ./makai doctor
```

---

## 14) Variáveis de ambiente (importantes)

- `MAKAICODE_DATA_DIR` — base de dados/runtime
- `MAKAICODE_CONFIG_DIR` / `OPENCODE_CONFIG_DIR` — config
- `MAKAICODE_BOOTSTRAP_DISABLE=1` — desliga bootstrap
- `MAKAICODE_OPENCODE2API_DISABLE=1` / `OPENCODE2API_DISABLE=1` — desliga auto-start opencode2api
- `MAKAICODE_OPENCODE2API_BIN` / `OPENCODE2API_BIN` — caminho do binário opencode2api
- `MAKAICODE_OPENCODE2API_HOME` — dir do serviço opencode2api
- `MAKAICODE_WHISPER_CPP_BIN`, `MAKAICODE_WHISPER_CPP_MODEL` — STT local
- `OPENCODE_PORT` / flag `--port` — porta do servidor

---

## 15) Pendências reais (o que falta)

1. Empacotar binários reais dos MCPs do fork (ou download+sha256+install) por OS/arch.
2. UI de progresso do bootstrap no desktop/TUI (ler `bootstrap-progress.json` / eventos).
3. Wizard/config explícita de opencode2api (credenciais/contas/modelos) e UX guiada.
4. Merge de config JSONC robusto e seguro com consentimento.
5. Portabilizar `.opencode/opencode.jsonc` e `.opencode/mcp-index.json` (remover paths absolutos).
6. Inventário completo com licença/URL/sha256/tamanho para todos componentes.
7. Release do fork com checksums/assinatura/updater.
8. E2E VM limpa Linux/Windows.

---

## 16) Tarefas que o ChatGPT pode automatizar (scripts)

- Script de build Linux/Windows + empacotamento overlay.
- Script de smoke test (`--version`, `bootstrap run --force`, `doctor`, `mcp doctor`).
- Script para validar `manifest.json` e `mcp/catalog.json` (schema, arquivos existentes, plataformas).
- Script para montar bundle full (`components/`, `assets/`, `docs/`, `bin/`).
- Script para instalar MCPs externos em `<DATA_HOME>/mcps/<id>/bin/`.
- Script para limpar estado de teste (`/tmp/makai-test`).
- Script para detectar porta ocupada e iniciar com fallback/diagnóstico.
- Script para gerar patch de portabilização de `.opencode/opencode.jsonc`.

---

## 17) Arquivos que o ChatGPT deve ler primeiro

1. `docs/REFERENCIA-COMPLETA.md` (este)
2. `docs/STATUS-HANDOFF.md`
3. `docs/PLANO-BINARIO-COMPLETO.md`
4. `packages/cli/src/bootstrap.ts`
5. `packages/cli/src/opencode2api.ts`
6. `packages/cli/src/server-process.ts`
7. `packages/cli/src/index.ts`
8. `packages/cli/script/build.ts`
9. `packages/cli/assets/manifest.json`
10. `packages/cli/assets/mcp/catalog.json`
11. `packages/app/src/shell/makai-onboarding.tsx`
12. `packages/ui/src/theme/themes/mytheme.json`
