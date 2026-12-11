# Otimizações e correções da interface Makai Coder

Registro contínuo. Cada item diz o sintoma, a causa, a correção e como foi verificado.

## 2026-12-07

### 1. Compactação de contexto travando
- **Sintoma**: chat preso em "compactando" por 10+ minutos; no banco a última mensagem era
  `{"status":"running","summary":""}` e nunca fechava.
- **Causa**: `usePrecomputed` esperava o resumo em background com `Fiber.await` sem deadline;
  e o estado `running` só era fechado em interrupção limpa (`Effect.onInterrupt`), ficando órfão
  quando o fiber morria por defeito ou o processo era morto.
- **Correção** (`packages/core/src/session/compaction.ts`):
  - deadline de 20 min (`COMPACTION_DEADLINE`) na espera do resumo;
  - `Effect.onExit` fecha o `running` em qualquer falha que não seja interrupção pura.
- **Verificação**: `tsc` limpo; 53 testes de compactação + 8 nativos/transporte passando.

### 2. Crash da interface por contexto de voz/servidor
- **Sintoma**: `fatal renderer error: Voice context must be used within a context provider`
  (e o mesmo para `Server context`), derrubando o renderer.
- **Causa**: `VoiceProvider` envolve a UI inteira, e `VoiceComposer`/`VoiceOverlay` liam o
  contexto com `useVoice()`, que lança exceção se o provider não estiver na árvore (comum em HMR).
- **Correção** (`voice/context.tsx`, `voice/composer.tsx`, `runtime/server/current.tsx`):
  `useVoiceOptional`/`useServerOptional` degradam para "sem UI de voz" em vez de derrubar.
- **Verificação**: `tsc` 0 erros; `oxlint` limpo; 325 testes de app (voz + servidor) passando
  com o comando oficial (`--conditions=solid`).

### 3. Comando /restart
- **Objetivo**: reiniciar a execução de um turno travado sem perder o estado.
- **Implementação** (`session/commands/use-session-commands.tsx`):
  `server.api.session.interrupt({ sessionID, resume: true })`, que interrompe o turno atual e o
  retoma a partir do estado salvo (o servidor já tem continuidade de execução no boot).
- **i18n**: `command.session.restart` (+ descrição e confirmação) em `en.ts` e `br.ts`.
- **Verificação**: `tsc` 0 erros; `oxlint` limpo.
- **Observação**: `/restart` usa o mecanismo de resume já existente; não reinicia o processo do
  servidor (isso é `opencode service restart` no CLI).

### 4. Background
- Já existe `session.background` (Ctrl+B, `session.background` API) para mover para segundo plano
  o trabalho bloqueante do turno atual. Trabalho pesado de ferramentas já roda como job de
  background no servidor, então a interface segue respondendo.
- **Pendência**: I/O pesado do renderer (abrir/editar arquivos grandes) ainda não foi movido para
  worker; é o próximo candidato.

### 5. Ciclo de import (resolvido)
- `runtime.tsx -> client.tsx -> current.tsx -> runtime.tsx` (aviso do Vite).
- **Causa**: `client.tsx` importava `useServer` de `current.tsx` só para o `useServerSDK`, e
  `current.tsx` importa `runtime.tsx` (`useGlobal`, `ServerCtx`), que por sua vez importa
  `client.tsx` (`createServerSdkContext`). Um ciclo no carregamento dos módulos.
- **Correção**: quebrado sem mexer nos 41 importadores de `useServerSDK`:
  - `runtime/server/server-context.ts` (novo): o contexto `Server` (`createSimpleContext`),
    com `health` vindo como accessor para não depender de `runtime`.
  - `current.tsx`: usa `serverContext` desse módulo; mantém `useServer`, `useServerOptional`,
    `useData` e `ServerProvider`.
  - `runtime/server/server-sdk.ts` (novo): `useServerSDK`, que importa `current`.
  - `client.tsx`: não importa mais `current`.
  - Os 41 arquivos que importavam `useServerSDK` de `client` passam a importar de `server-sdk`
    (caminho do import trocado; comportamento idêntico).
  - `packages/stories/vite.config.ts`: alias de `server-sdk` para o mesmo mock que `client`.
- **Verificação**: `tsc` 0 erros em `packages/app`; `oxlint` limpo; 325 testes (voz + servidor)
  passando com o comando oficial (`--conditions=solid`).

### 6. Erro pré-existente de typecheck em data-app
- **Sintoma**: `bun turbo typecheck` falhava em `@opencode/data-app` com 9 erros em
  `src/i18n.ts` e `src/share/card.ts`.
- **Causa**: em `packages/data/app/src/i18n/br.ts` as chaves do cabeçalho foram renomeadas para
  `header.tryMakai`/`header.tryMakaiShort`, mas o tipo `Dict` exige as chaves do `en`
  (`header.tryOpenCode`/`header.tryOpenCodeShort`). O `Dict` quebrava e contaminava `translate`,
  gerando os erros em cascata no `card.ts`.
- **Correção**: renomear as chaves do `br.ts` de volta às do `en` (mantendo o texto em português).
- **Verificação**: `bun run typecheck` em `packages/data/app` → 0 erros em 116 arquivos.

### 7. Erro pré-existente de typecheck em gui-plugins
- **Sintoma**: `@opencode/gui-plugins` falhava com `src/icon-name.typecheck.ts(9,14)`.
- **Causa**: o fork adicionou os ícones `microphone` e `speaker` (TTS/STT) ao catálogo do app,
  mas o tipo gerado `AppIconName` do GUI SDK não os tinha.
- **Correção**: `bun run generate` em `packages/plugin` (regenera `icon-name.ts`).
- **Verificação**: `bun run typecheck` em `packages/gui-plugins` → 0 erros em 1.708 arquivos.

### 8. Vazamento de memória na compressão do wallpaper
- **Sintoma**: possível pressão de memória na interface ao escolher/trocar imagem de fundo.
- **Causa**: `toDataUrl` em `packages/app/src/shell/wallpaper.tsx` decodificava a foto inteira
  com `createImageBitmap` e nunca chamava `bitmap.close()`; e se o canvas falhasse, o bitmap
  também vazava.
- **Correção**: `bitmap.close()` em `finally`.
- **Verificação**: `tsc` 0 erros; `oxlint` limpo.

### 9. I/O pesado no renderer: compressão do wallpaper num worker
- **Sintoma**: a interface podia travar ao escolher/trocar a imagem de fundo.
- **Causa**: decodificar a foto inteira (`createImageBitmap`) e reencodar como JPEG
  (`canvas.toDataURL`) roda na main thread e bloqueia a UI durante a operação.
- **Correção** (`packages/app/src/shell/wallpaper.tsx` + `wallpaper.worker.ts` novo): a escala e o
  encode JPEG rodam num Web Worker (module worker, `OffscreenCanvas` + `convertToBlob`); o
  renderer só recebe a data URL final. Se o navegador não suportar module worker, cai no caminho
  inline anterior (com o `bitmap.close()` do item 8).
- **Verificação**: `tsc` 0 erros; `oxlint` limpo.
### 10. Barra de rolagem do chat "travada": custo das animações do fundo
- **Sintoma**: rolar o chat parece travado/estranho.
- **Análise** (ao vivo, via CDP, no app rodando com `--disable-gpu`): a barra é o polegar custom do
  `ScrollView` e a lógica de scroll (wheel, follow, retomada ao fim) funciona. A causa era o custo
  por frame das partículas do tema Matrix: eram centenas de nós DOM, cada coluna animando
  `transform` com `will-change` (uma camada por coluna) e repintando texto com sombra por frame.
  Sem composição por GPU, um frame idle custava ~100-120ms (~8 fps), e o custo crescia com o
  número de colunas. Confirmado por A/B: com o texto das colunas removido (mas a chuva mantida),
  o frame caía para ~14ms. A `mask-image` da timeline custa ~10ms; o `backdrop-filter` do polegar,
  pouco. Também se confirmou que esta máquina tem GPU real (RTX 3060 + RX 580), mas o Electron 44
  aqui não inicializa GL (`gl=none, angle=none`) e o app é iniciado com `--disable-gpu`, então a
  rasterização é toda na CPU.
- **Correção** (`packages/app/src/shell/particles.tsx`, novo `matrix-rain.ts` e `matrix-worker.ts`):
  o Matrix deixou de ser DOM animado e virou UM canvas: cada coluna é pré-renderizada uma vez
  (trail + glifos do head com o brilho) e um frame é só uma sequência de `drawImage`. O desenho roda
  num Web Worker com `OffscreenCanvas` (`transferControlToOffscreen`) quando disponível, então o
  scroll e a UI não disputam frame com ele; sem suporte, cai na thread principal. Nenhuma partícula
  ou coluna foi removida, e a chuva continua animando normalmente (sem pausas).
- **Verificação**: `tsc` 0 erros em `packages/app`; 519 testes de `src/shell` passando; ao vivo,
  idle ~24ms e scroll ~24ms por frame (antes ~100-120ms), com 1 canvas e 0 colunas DOM.

### 11. GPU nativa do Electron (X11 e Wayland)
- **Sintoma/pergunta**: "que Electron tem suporte nativo para GPU?" com `gl=none, angle=none` no
  app rodando.
- **Causa**: nenhuma versão do Electron "liga" GPU por configuração; o Chromium usa a GPU por padrão.
  Nesta máquina o app era iniciado com `--disable-gpu` (em `abrir-makai.sh`), o que desliga GL,
  composição acelerada, rasterização e WebGL. O `gl=none, angle=none` do app atual vem só disso.
  A sonda inicial (`app.getGPUInfo()` antes de criar janela) também reporta `gl=none` mesmo sem o
  flag, porque o GL só inicializa quando há um contexto real (janela/WebGL) -- isso não indicava
  falta de suporte da máquina.
- **Verificação** (Electron 44.9.1, mesma máquina, RTX 3060):
  - Com uma janela real + WebGL, **sem nenhum flag** e sem `--disable-gpu`:
    - X11: `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0)`,
      `gpu_compositing=enabled`, `rasterization=enabled`, `opengl=enabled_on`, `webgl=enabled`.
    - Wayland: idem, `OpenGL ES 3.2`.
  - Com `--disable-gpu`: tudo `disabled_software` / `disabled_off` (estado anterior).
  - Vulkan continua `disabled_off` por padrão, mas irrelevante: ANGLE usa OpenGL por cima da GPU.
  - WebGPU/Vulkan não é necessário; o caminho acelerado já é o padrão.
- **Correção** (`abrir-makai.sh`): removido o `--disable-gpu` do launch. Mantidos:
  `MAKAI_OZONE_PLATFORM` (padrão `wayland`; `x11` força X11) e `MAKAI_DISABLE_GPU=1` para quem
  quiser forçar CPU (ex.: driver problemático). Nenhuma flag de `--use-gl`/`--use-angle` é
  necessária neste ambiente.
- **Observação**: a otimização do item 10 (Matrix em canvas no worker) continua válida e não depende
  da GPU; com GPU ela só ganha ainda mais folga.

### 12. WAL do SQLite crescendo sem limite
- **Sintoma**: `makai.db-wal` com 14 MB e `makai-local.db-wal` com 16 MB (839 frames pendentes),
  apesar de `journal_mode=WAL` estar correto e os bancos estarem íntegros.
- **Causa**: `packages/core/src/database/database.ts` abria o banco com WAL, `synchronous=NORMAL`,
  `busy_timeout=5000` e cache de 64 MB, mas nunca configurava `wal_autocheckpoint` nem limite de
  tamanho do WAL. Com o default do SQLite (1000 páginas) e leitores longos bloqueando o checkpoint
  passivo, o arquivo WAL cresce sem teto.
- **Correção** (`packages/core/src/database/database.ts`): adicionado
  `PRAGMA wal_autocheckpoint = 256` (checkpoint a cada ~1 MiB) e `PRAGMA journal_size_limit = 8388608`
  (teto de 8 MiB para o WAL). Passa a valer após reiniciar o servidor.
- **Verificação**: teste com conexão aberta durante 600 transações: WAL ~1,06 MB com os pragmas vs
  ~4,12 MB no default (4x menor). Bancos reais: checkpoint manual drenou os WALs para 0 e
  `PRAGMA integrity_check` retornou `ok` em ambos.

### 13. MCP system-tools não era compartilhado pelo pool
- **Sintoma**: o mesmo MCP ativo em vários diretórios/sessões gerava um processo por diretório
  (2-3 instâncias de system-tools/fork-tools/electron-tools), somando 32 processos MCP (~539 MB RSS).
- **Causa**: o pool de MCP (`packages/core/src/mcp/pool.ts`) só compartilha conexões que negociam
  o protocolo `2026-07-28`. Os MCPs empacotados são hand-rolled e respondiam sempre
  `protocolVersion: "2024-11-05"` no `initialize`, então nunca eram compartilhados. Além disso,
  havia dois servidores Makai rodando (global + fork), cada um subindo o catálogo inteiro.
- **Correção** (`packages/cli/assets/mcps/system-tools/system-tools-mcp.ts`): o servidor agora
  responde ao probe `server/discover` anunciando `["2026-07-28", "2024-11-05"]`, aceita requisições
  modernas (sem `initialize`, identificadas pelo `_meta.io.modelcontextprotocol/protocolVersion`)
  e mantém o caminho legado intacto. Adicionado teste de pool com stdio em
  `packages/core/test/mcp.test.ts` ("shares one stdio connection between Locations"), usando o
  fixture `packages/core/test/fixture/mcp-modern.ts`.
- **Verificação**: 4 cenários manuais (probe discover, tools/list moderno sem initialize, legado
  initialize+tools/list, recusa sem initialize e sem `_meta`); teste novo passa provando 1 único
  spawn para 2 Locations. O teste pré-existente "shares one connection and one tool list between
  Locations" (remote/HTTP) já falhava antes desta mudança (confirmado com git stash).

### 14. Erros e armadilhas encontrados na avaliação
- **`abrir-makai.sh`** executa `packages/opencode/src/index.ts`, que não existe; a entrada real é
  `packages/cli/src/index.ts`. **RESOLVIDO**: o script atual já usa `packages/desktop dev`.
- **Paths `/run/media` nos configs de MCP** (`.opencode/opencode.jsonc` e
  `runtime/config/makai_coder/makai.jsonc`): o fork agora está montado em `/mnt/...`, então
  `/run/media/cas/...` não existe. **RESOLVIDO**: 38 paths reescritos para o local real instalado
  (`~/.local/share/makai/mcps/<id>/bin/...`, `~/.config/makai`, `~/.local/share/makai`,
  `mcp-bin/` do fork), com cada destino validado no disco. Sobraram 3 paths sem equivalente
  (`extras`, `browsers`, `dist/makai_coder`) em servidores desabilitados (aleph/gsd/web-tools).
- **`local-ai.json`**: apontava para `models/uncensored` no fork, que não existe (o GGUF de 18 GB
  estava na lixeira de `/mnt/8814f9b8-...`). **RESOLVIDO**: o GGUF foi restaurado da lixeira para
  `/mnt/8814f9b8-24e9-45da-9696-4b257a6c9b04/models/uncensored/` e o `local-ai.json` atualizado
  (backup em `/tmp/makai/local-ai.json.bak-*`). O modelo `Q4_K_M` (apontava para
  `/mnt/926f111f-...`, disco não montado e fora do fstab) foi removido do config em 2026-12-07
  (backup `/tmp/makai/local-ai.json.bak2-*`); a pasta de scan desse disco ficou, é inofensiva se
  o disco voltar a ser montado.
- **`extras` (aleph/gsd) recriado**: o pacote original não existe em lugar nenhum; os dois MCPs
  foram reimplementados com o SDK oficial `@modelcontextprotocol/server` (fonte em
  `packages/cli/assets/extras/`, bundles em `packages/cli/assets/mcps/extras/bin/`, componente
  `extras` no manifest, instalação pelo `installMcpBundle()`). Testados via stdio: aleph 6 tools,
  gsd 4 tools. Instalados no data dir em 2026-12-07. Guia em `docs/MCP-SISTEMA.md`.
- **`extras` ausente**: não é link quebrado, é ferramenta opcional não instalada.
  `script/sync-mcp.ts` instala `extras` a partir de `runtime/tools/.local/share/makai_coder/extras`
  (inexistente neste disco; sem fonte para reinstalar). Os MCPs que o usam (aleph, gsd) ficam
  desabilitados pelo bootstrap quando o binário falta; nada quebra.
- **Browsers do Playwright**: **RESOLVIDO** em 2026-12-07 instalando no prefixo portátil
  `{env:MAKAICODE_DATA_DIR}/.local/opt/makai_coder-external/`: Chromium 148 (chromium-1223 +
  headless shell + ffmpeg, 641 MB), o CLI `playwright@1.60.0` em `bin/playwright` e
  `chrome-devtools-mcp@1.15.0` em `bin/chrome-devtools` (`bun add` local). O `web-tools`
  resolve `browsersExists: true`, `playwright`, `chromeDevtools` e `chromium`; screenshot de
  teste gerado (1280x720 PNG). Nenhum caminho fixo: tudo sai de
  `MAKAICODE_DATA_DIR`/`MAKAICODE_TOOLS_DIR`.
  Também corrigido: o `external` do web-tools usava `makaicode-external` no código, mas o config
  aponta `makai_coder-external`; o código foi alinhado ao config (asset do fork + cópia instalada).
- **bun**: `packageManager` declarava `bun@1.4.4` mas a máquina roda 1.4.5. **RESOLVIDO**: atualizado
  para `bun@1.4.5`.
- **Links fixos em config (erro sério do projeto)**: configs e o bootstrap geravam caminhos absolutos
  da máquina que instalou. **RESOLVIDO**: tudo passou a ser simbólico via `{env:...}`
  (`MAKAICODE_DATA_DIR`, `MAKAICODE_CONFIG_DIR`, `HOME`), exportados no startup do CLI; o bootstrap
  gera `command`/`environment` simbólicos e `_managed` guarda o path real só para o doctor. Regra e
  guia em `docs/LINKS-SIMBOLICOS.md`.
- **Dois servidores Makai rodando** (global + fork), duplicando o catálogo de MCPs. **PENDENTE**: é
  decisão de operação manter só um.
- **Teste pré-existente do pool (remote)**: `bun test packages/core/test/mcp.test.ts -t "shares one
  connection and one tool list"` falha da raiz do monorepo (artefato do `do-not-run-tests-from-root`),
  mas **passa** rodando de `packages/core` (1 pass, 0 fail). Não é bug real.

### 15. Bateria de testes do packages/core: 27 falhas classificadas e corrigidas
Sintoma: a suíte do core (bun run script/test.ts) fechava com 8004 pass / 27 fail.
Triage:
- **11 GitLab OAuth** (test/plugin/provider-gitlab-oauth.test.ts): o callback usa a porta fixa
  8080, ocupada nesta máquina pelo opencode2api (o próprio provider da sessão). O teste
  "reports EADDRINUSE..." justamente cobre esse caso. **Ambiental**, não é bug.
- **Isolamento de home** (test/preload.test.ts): dependia de OPENCODE_TEST_HOME, só definido
  por script/test.ts; rodar bun test direto quebrava. O child também comparava o dir de
  config antigo opencode com o makai do fork.
- **Config de sistema** (test/config/config.test.ts): esperava /etc/opencode,
  Application Support/opencode, ProgramData/opencode; o fork usa makai.
- **Watch de config** (test/config/config.test.ts): o fork adiciona makai.json/makai.jsonc
  à lista observada; a expectativa não os incluía.
- **Git trees > check-ignore exit 128** (test/git.test.ts): o git nesta máquina roda em
  pt_BR.UTF-8 e emite "linha de configuração inválida"; o teste esperava "bad config line".
- **Worktree force-remove** (test/worktree.test.ts): forceRequired era detectado por regex
  só em inglês ("contains modified or untracked files"); com git localizado não casava.
- **McpInstructions** (test/mcp-instructions.test.ts): o fork prefixa o bloco com o aviso de
  MCPs inativos por padrão e "Active for this request: ..."; as expectativas estavam no formato
  antigo.
- **ConfigNormalize** (test/config/normalization.test.ts): o fork adiciona mcp.lazy,
  mcp.autoBudget e mcp.router, mas o normalizador só repassava servers/timeout, jogando
  esses campos fora (bug real de perda de configuração, não só teste desatualizado).

Correções:
- src/config/normalize.ts: repassa mcp.lazy, mcp.autoBudget e mcp.router (antes viravam
  diagnóstico "invalid"/"unsupported" e sumiam do config normalizado).
- src/git.ts: forceRequired também reconhece a mensagem em português ("modificados ou não
  rastreados").
- script/test.ts e test/preload.ts: LC_ALL=C/LANG=C (mensagens do git em inglês, estáveis
  independente do locale) e OPENCODE_CONFIG_DIR alinhado ao dir real do fork (.config/makai).
- Testes atualizados para a marca/estrutura do fork: preload.test.ts, config/config.test.ts
  (dir de sistema + names do watcher), mcp-instructions.test.ts, normalization.test.ts.

Verificação: cada arquivo re-rodado isolado (preload 3/0, config 50/0, mcp-instructions 5/0,
normalization 48/0 estável em 3 rodadas, worktree+git 55/0). Suíte completa do core re-rodada
em seguida para o total final.

## Avaliação MCP por MCP (2026-12-07)

- **rea**: 240 tools, `rea doctor` healthy (v6.8.0, catálogo 240/240). Análise profunda de binários
  (PE/ELF/APK/JS...) depende de provider externo; nenhum está configurado nesta máquina
  (Ghidra precisa de `GHIDRA_INSTALL_DIR` + JDK 21+, Hopper/IDA/Kuna ausentes). O Ghidra 12.1.2 do
  toolkit GF serve como instalação, mas não há JDK no disco. `open_binary`/`binary_session`/
  `detect_format_magic` funcionam sem provider (abriu GrandFantasia.exe: PE x86, sha256
  b6a7cb9a...).
- **traducao**: 6 tools respondem, mas o catálogo embarcado está vazio (`entries: []`, root do
  manifesto aponta para o layout antigo /mnt/8814f9b8-.../makai_CODER/... que não existe). Os
  dados reais do projeto de tradução estão em Server_Dokers/documentos/docs/05-traducao e no
  toolkit GF; não há gerador de manifesto no repo.
- **fork-tools**: 5 tools respondem; FORK-MANIFEST.json tem `entries: []` e root antigo
  inexistente (mesma origem). O catálogo precisa ser regenerado a partir do fork original, que não
  está em nenhum disco montado.
- **wine-tools**: OK de verdade (wine 11.23 detectado, umu-run, winetricks; `umu_compat_lookup`
  achou Cyberpunk 2077 = umu-1091500). ProtonTricks ausente.
- **linux**: 23 tools, `get_system_information` e `get_listening_ports` testadas com resultados
  reais (Garuda, kernel 7.3.6).
- **gsd**: 4 tools; dry-run e whitelist de `gsd_command` conferidos (`rm -rf` recusado).
- **gf-tools**: ver seção acima (gf_verify e gf_run corrigidos).

## 2026-12-08

### 1. Porta configurada tratada como explícita (`server-process.ts`)
- **Sintoma**: dois testes falhavam. `service-lifecycle` "an unrelated process on the port gets an
  actionable error, then the service starts" (`conflict` vinha `undefined`: o serviço subia em vez
  de reportar conflito) e `service` "unresponsive managed port occupancy reports a bounded
  conflict" (o processo não saía; exit esperado 1, recebido `undefined` após 30s).
- **Causa**: `explicitPort` só era `true` quando a porta vinha de `options.port` (flag). Quando vinha
  do arquivo de config (`config.port`), o binário a tratava como "não pedida" e fazia auto-fallback
  para uma porta livre, mascarando o conflito.
- **Correção** (`packages/cli/src/server-process.ts`): `explicitPort = options.port !== undefined ||
  config.port !== undefined`. Só o padrão do canal (sem porta pedida) pode cair para outra porta.
- **Verificação**: `service-lifecycle` 7/0; `service` 32/0; retry-bind na mesma porta continua
  passando.

### 2. Caminho do binário curl inconsistente entre install, updater, uninstall e desktop
- **Sintoma**: `updater-install` "curl method detection resolves symlinked home directories"
  falhava (`method()` retornava `undefined`).
- **Causa**: o instalador real (`install`, raiz, linha 69), o desktop (`install-cli-machine`,
  `desktop-cli.ts`), o gui-plugins (ssh/wsl) e o `retained-image.ts` usam `$HOME/.opencode/bin`
  com marcador `# opencode`, mas o `updater` procurava `$HOME/.makai/.opencode/bin` e o `uninstall`
  limpava `.makai/bin` com `# makai`.
- **Correção**:
  - `packages/cli/src/services/updater.ts`: `curlPath` = `$HOME/.opencode/bin/opencode[.exe]`.
  - `packages/cli/src/commands/handlers/uninstall.ts`: `cleanShellConfig` casa `.opencode/bin` e
    `# opencode`.
- **Verificação**: `updater-install` 38 pass / 0 fail (5 skip = Windows) com
  `MAKAI_UPDATE_URL='https://updates.example/update/api'`; typecheck limpo (`bun run typecheck`).

### Ambiente de teste
- O host exporta `MAKAICODE_CONFIG_DIR`/`MAKAICODE_DATA_DIR` e roda um daemon 2API real na 8080 que
  escreve no stderr dos filhos. Isolar com:
  `env -u MAKAICODE_CONFIG_DIR -u MAKAICODE_DATA_DIR MAKAICODE_BOOTSTRAP_DISABLE=1 MAKAICODE_OPENCODE2API_DISABLE=1 bun test ...`
- `updater-install` exige `MAKAI_UPDATE_URL` (o fork bloqueia update in-place sem ele).

## 2026-12-08 (continuação)

### 3. Transparência da interface quebrava com foto animada de fundo
- **Sintoma**: com uma foto **animada** (gif/apng/webp) como fundo, as superfícies voltavam a
  ficar opacas por cima da animação; com foto normal a transparência funcionava.
- **Causa**: `applyDom` removia `data-makai-wallpaper` do `<html>` quando a foto era animada
  (ela é desenhada no canvas, não como background CSS), e as 17 regras de remapeamento de
  transparência em `wallpaper.css` dependiam desse atributo. O ajuste que faz o player decodificar
  no tamanho do monitor só tornou a animação ativa o bastante para expor o defeito.
- **Correção**:
  - `wallpaper.tsx`: novo `applyActive()` mantém `data-makai-wallpaper-active` no `<html>`
    sempre que há foto (animada ou não), chamado de `applyDom`, `setWallpaper` e no boot.
  - `wallpaper.css`: as regras de superfície passam a casar `html[data-makai-wallpaper-active]`
    (o `.makai-wallpaper`/transição continua no atributo antigo).
  - `shell.tsx`: a classe `makai-wallpaper` agora fica sempre que há foto (o canvas animado é
    filho transparente), e o canvas voltou a ficar abaixo da interface (sem `z-[-1]` negativo).
- **Verificação**: `tsc -b` limpo; reload forçado da interface via CDP mostrando
  `data-makai-wallpaper-active` presente, canvas visível e opacidades (fundo 25%, controles 20%)
  aplicadas com a animação ativa.
- **Reabertura (mesmo dia)**: a transparência voltou a falhar. Causa real: uma edição paralela
  deixou o grupo de seletores inválido (`html[data-makai-wallpaper-active], html[data-makai-wallpaper-base] .bg-...`),
  em que só o segundo ramo casava o descendente; ninguém define `data-makai-wallpaper-base`. Corrigido
  expandindo cada seletor do grupo para os dois atributos. Verificado ao vivo: o fundo passou a
  `color(srgb ... / 0.22)` (antes `rgb(2, 10, 3)` opaco).
- **Animação congelada no 1º frame**: o worker media o orçamento de 200 ms já no primeiro frame, que
  inclui a inicialização do decoder no tamanho da janela (1600x872, GPU em software); ele postava
  `still` e parava. Contadores expostos (`makaiWallpaperStats()`): 1 frame, 1 desistência. Correção
  (`wallpaper-player.worker.ts`): período de graça de 5 frames antes de medir o orçamento e remoção do
  `createImageBitmap` com resize redundante (o decoder já entrega em `desiredWidth/Height`). Depois:
  67 frames, 0 desistências.
- **Notas na interface**: linhas em Configurações > Aparência (`appearance.tsx`) explicando onde fica a
  transparência, o bug dos seletores e o da animação.
- **Fase de revisão da interface (reabertura)**:
  - **Tema "não aplicado"**: o tema aplica (data-theme=makai-matrix, tokens e style #oc-theme
    presentes). O defeito era a camada `.makai-particles` com `z-index: 0`: fixa cobrindo a janela
    inteira, ela pintava a chuva POR CIMA da interface. Agora `z-index: -1` (`makai-theme.css`),
    atrás dos painéis e visível só nas margens.
  - **Ordem de camadas da foto animada**: o canvas da animação (z auto) cobria a chuva Matrix;
    agora fica em `z-[-2]` (fundo estático <= canvas animado(-2) < partículas(-1) < transição(-1,
    ::after) < interface).
  - **Animação ao escolher GIF/WebP manualmente**: `wallpaper.worker.ts` reencodava tudo como JPEG
    (só o 1º frame) e o tipo vinha do nome. Agora um animado (gif, webp com ANIM, png com acTL) passa
    intacto e o worker devolve o mime; `wallpaper.tsx` decodifica o data URL (`animatedPhoto`) e
    liga o player do canvas em `setWallpaper`.
  - **Verificação**: `tsc -b` limpo; ao vivo via CDP: `.makai-particles` z -1, canvas da foto z -2
    visível, `makaiWallpaperStats()` com 1607 frames e 0 desistências.
- **Áudio (voz e TTS) ao navegar/minimizar**:
  - **TTS da mensagem**: toca via piper + paplay no processo main do Electron (`AppSpeak`), com
    `speaking` global; a promessa resolve no fim da reprodução. Minimizar/trocar de sessão no renderer
    não derruba o processo de áudio.
  - **Transcrição**: `MediaRecorder` no editor (`composer/editor/editor.tsx`, `useDictation`) e
    whisper no main (`AppTranscribeAudio`). O resultado é inserido por `document.execCommand`.
  - **Chamada de voz**: `VoiceProvider` fica no Root, acima das rotas (`app.tsx`), então trocar de
    sessão não desmonta o contexto; `session.viewed` só reenvia instruções.
  - **Throttling**: o Electron pausa timers/rAF de janela oculta; o áudio do main não é afetado, mas
    `backgroundThrottling: false` nas `webPreferences` é o ajuste indicado se o medidor de nível ou o
    canvas travar com a janela minimizada.
- **Tamanho e modularização**: `packages/app/src` tem 318.624 linhas (.ts/.tsx/.css). Os maiores são
  `settings/settings.css` (2493), `composer/editor/editor.tsx` (1879) e `runtime/i18n/en.ts` (1653,
  repetido nas várias línguas). `editor.tsx` concentra editor, ditado e barras: candidato a extrair
  `useDictation` para um módulo próprio.

## 2026-12-11 — MCP: ativação, wrappers extras e protocolo moderno

**Sintoma**: ao ativar por contexto, `aleph` e `gsd` falhavam com
`Module not found ".../mcps/web-dev/bin/aleph-mcp.js"`; `system-tools` falhava com
`Invalid result for tools/list: missing required resultType`; `makaicode-tools` gerava
`Received a response for an unknown message ID: ... notifications/initialized`.

**Causa**:
1. `installMcpBundle()` (`packages/cli/src/bootstrap.ts`) gravava sempre os launchers
   `aleph-mcp.sh`/`gsd-mcp.sh` para *qualquer* componente `mcp-bundle`, usando o `id` do
   componente corrente. Como o manifest instala `extras` → `code-quality` → `web-dev`, o último
   (`web-dev`) sobrescrevia os wrappers, que passavam a apontar para
   `<DATA>/mcps/web-dev/bin/{aleph,gsd}-mcp.js` (inexistente). O bundle real sempre existiu em
   `<DATA>/mcps/extras/bin/`.
2. Os servidores hand-rolled `system-tools` e `shell-tools` anunciavam `2026-07-28` em
   `server/discover`, mas respondiam `tools/list`/`tools/call`/`ping` no formato legado. O cliente
   MCP 2.4.0, na era *modern*, exige `resultType:"complete"` em todo resultado e, para métodos
   cacheáveis (`tools/list`), também `ttlMs` e `cacheScope`.
3. `makaicode-tools` tratava `notifications/initialized` como requisição e respondia com erro
   (`id` ausente), o que o cliente reporta como resposta para ID desconhecido.

**Correção**:
- `packages/cli/src/bootstrap.ts`: derivar os launchers dos próprios `comp.bins` terminados em `.js`
  (e só quando o arquivo foi instalado), em vez de uma lista fixa. Assim só `extras` cria
  `aleph/gsd` e nenhum bundle posterior clobbera.
- `packages/cli/assets/mcps/system-tools/system-tools-mcp.ts` e
  `packages/cli/assets/mcps/shell-tools/shell-tools-mcp.ts`: em requisição modern, incluir
  `resultType:"complete"` em `server/discover`, `ping` e `tools/call`; em `tools/list`, acrescentar
  `ttlMs:0` e `cacheScope:"private"`. O caminho legado (`2024-11-05`) fica inalterado.
- `packages/cli/assets/mcps/makaicode-tools/makaicode-tools-mcp.ts`: ignorar notificações
  (`id === undefined || method.startsWith("notifications/")`).

**Verificação (ambiente vivo)**:
- Probe moderno direto: `server/discover` e `tools/list` retornam `resultType=complete`,
  `ttlMs=0`, `cacheScope=private`, 6 tools.
- `aleph`/`gsd` via wrapper corrigido: `initialize` OK (6 e 4 tools).
- `makaicode-tools`: notificação não gera resposta; `tools/list` = 4 tools.
- Fim a fim (`mcp_focus_session`): 3 de 21 ativos — aleph 6, gsd 4, system-tools 6 (~1,1k tokens);
  `cpu_usage()` e `aleph_search()` executaram; `keep: []` voltou a 0.
- `linux` (mcp-python 1.7.0): `tools/list` = 23 tools; a lentidão de import gera avisos, não falha.

**Sincronização de build**: os fontes corrigidos também foram propagados para
`packages/cli/.cache/bootstrap-assets/{linux-x64,linux-arm64,windows-x64}/mcps/...` e
`packages/cli/dist/cli-{linux-x64,windows-x64}/assets/mcps/...` (diff vazio vs. fonte).

**Origem dos pacotes**: em `packages/cli/assets/mcp/catalog.json`, `system-tools`, `aleph`, `gsd` e
`makaicode-tools` têm `source: fork` — não há repositório externo a baixar, a correção é no fork.
`linux`/`gdb`/`ghidra` são `external-stdio` (venv do mcp-python, já instalados e funcionais).

