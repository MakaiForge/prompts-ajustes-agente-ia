# Estado atual dos agentes e do ambiente (2026-12-07)

## Agentes
- `unrestricted.md` (primário) — presente no repo `.opencode/agents/` (5457 bytes) e em
  `~/.config/opencode/agents/` (3723 bytes). Permissões: `*/*` allow. Contrato de laboratório +
  Makai Core (fluxo técnico, anti-loop, estilo opencode).
- `translator.md` (subagente) — em `~/.config/opencode/agents/` (17608 bytes). Tradução preservando
  termos técnicos e glossários.

## Knowledge (`~/.config/makai/knowledge/`)
- `INDEX.md` (master index), `PROMED.md` (gerado por `script/gen-knowledge.ts`; não editar à mão).
- Categorias: ai-image-gen, ai-local-inference, ai-tools, ai-workflows, api, architecture, checklists,
  cicd, code-quality, css, database, decisions, decision-trees, design-patterns, electron, errors,
  examples, git, image-processing, js-ts, lessons, linux, makai, nodejs, opengl, patterns, performance,
  playbooks, projects, protocols, python, qwen3-coder-setup, react, reason, runtime, sd-webui,
  security, stable-models, templates, testing, wallpaper-engine.
- Novos nesta sessão: `errors/tool-not-responding.md`, `protocols/tool-usage.md` (com seções json/regex/text).

## MCPs (catálogo do PROMED)
aleph, computer, electron-tools, forge-tools, fork-tools, gdb, gf-tools, ghidra, gsd, linux,
makaicode-tools, rea, makai-forger-download, makai-forger-proton, makai-forger-system, system-tools,
traducao, web-tools, wine-tools.

## Mudanças desta sessão (2026-12-07)
- Nova tool `json` (`packages/core/src/tool/plugin/json.ts`): query por JSON Pointer, validate, format. Registrada em `internal.ts`. tsc limpo + teste.
- Nova tool `regex` (`packages/core/src/tool/plugin/regex.ts`): test (matches com índice e grupos), replace, split. Registrada em `internal.ts`. tsc limpo + testes (json+regex 3 pass).
- Executor de tool (`packages/core/src/tool.ts`): timeout por tipo de tool + retry único de tool idempotente após timeout.
- Shell: race de saída NÃO se reproduz nesta versão (latch `outputDone`); coberto por `session-shell.test.ts`.

## Backups
- `backups/agents-backup-20261207-202818.zip` (estado original).
- `backups/estado-pos-fase1-20261207-210016.zip` (após fase 1 + tool json).

## Mudanças desta sessão (segunda fase)
- Tools novas: `json`, `regex`, `text`, `diff`, `sql` (`packages/core/src/tool/plugin/`, registradas em `plugin/internal.ts`;
  `Database.node` adicionado aos nodes do internal).
- Lote 1 do roadmap: `hash`, `csv`, `html`, `css`, `http` (5 tools + testes; http usa fetch com timeout e truncamento).
- Lote 2 do roadmap: `url`, `uuid`, `slug`, `hex`, `color`, `math` (6 tools + testes; math sem eval, parser próprio).
- Lote 3 do roadmap: `ini`, `jsonl`, `markdown`, `xml`, `toml` (5 tools + testes). `yaml` pendente de lib real.
- Correção: `text.test.ts` importava `Effect` sem usar (quebrava o tsc); removido. `ini` stringify reordena seções (teste ajustado).
- Verificação pós-Lote 3: `bun test src/tool/plugin/` = 75 pass / 0 fail (20 arquivos); tsc do core limpo.
- Lote 4 do roadmap: `jwt`, `hmac`, `semver`, `cron`, `path` (5 tools + testes; `glob` já existia).
- Lote 5 do roadmap: `archive` (zip/tar/gzip via Bun/Node nativos), `image-info`, `audio-info`, `ip`, `dns` (5 tools + testes).
- Correções: `semver` x-ranges (1.x, 1.2.x); `path` dirname preserva root; `cron` regra dia/dia-da-semana; `ip` cidr não exige ip; `archive` tipagem Buffer/Uint8Array + helper tar morto removido.
- `yaml`: dependência `yaml@2.9.1` adicionada ao core; tool `yaml` (parse/stringify/validate, anchors/aliases/multi-doc).
- Lote Avatar/VTuber: `glb-info`, `vrm-info`, `vrm-validate`, `mesh-info`, `bvh-info`, `blendshape-map`, `osc-decode` (+ helpers `gltf.ts`, `vrm-schema.ts`). Doc: `docs/agents/VTUBER-AVATAR.md`.
- Correções: `bvh-info` contava frames pela linha errada (agora `Frames:`); testes OSC montavam pacotes sem padding de 4 bytes; `vrm-schema` faltava `pattern`/`minLength`.
- Verificação final: `bun test src/tool/plugin/` = 157 pass / 0 fail (38 arquivos); tsc do core limpo.
- UI: tempo decorrido ao vivo em shell e nas tools genéricas (`session-ui/src/tools/elapsed.ts` + `ToolProps.time`).
- Core: timeout por tool + retry único de tool idempotente (`packages/core/src/tool.ts`).
- Verificação: typecheck session-ui (0 erros) e core (0 nos arquivos novos); testes core 20 pass / 0 fail; elapsed 4 pass.

## Ícones e bandeja do sistema (tray) (2026-12-08)
- Ícones substituídos em `packages/desktop/resources/icons/` a partir de `icone/` (logo 512, barra de tarefas 1024, .ico 7 tamanhos, GIF animado):
  - Janela/barra de tarefas: `icon.png`, `icon.ico`, `icon.icns` (montado à mão em Python a partir dos PNGs, sem iconutil), `dock.png`, conjunto `16..1024x1024`, logos MSIX `Square*`/`StoreLogo`.
  - Bandeja: `tray.png` (32) + `tray-16/32/64.png` + `tray-frames/frame-NN.png` (GIF dividido em 5 frames de 32px).
- Tray NOVO (`packages/desktop/src/main/notifications/tray.ts` + `tray-frames.ts`/`.test.ts`): ícone na área de notificação com menu "Abrir Makai"/"Sair" e clique traz a janela; frames do GIF animados em timer (120ms). Instalado em `lifecycle/environment.ts` (`prepareDesktop`), destruído no `will-quit`. Funciona em KDE/GNOME (com extensão AppIndicator)/XFCE e Wayland/X11; Windows na bandeja; macOS na barra de menu.
- `electron-builder.config.ts`: `extraResources` agora copia `resources/icons` para `process.resourcesPath/icons` em toda plataforma (antes só existia como hicolor no Linux).
- Verificação: `tsc --noEmit` limpo (desktop); `bun test src/main src/shared` = 483 pass / 1 skip / 0 fail. Backup dos ícones antigos em `/tmp/makai/icons-backup-*.tgz`.
- Limites honestos: animação da bandeja depende do ambiente (AppIndicator no GNOME precisa de extensão); a janela transparente ao KDE (janela Electron `transparent`/`vibrancy`) ainda NÃO foi feita.

## Fotos animadas gigantes sem travar (2026-12-08)
- `app/src/shell/wallpaper-player.ts` + `wallpaper-player.worker.ts`: GIF/APNG/WebP animados são decodificados no worker com `ImageDecoder` (WebCodecs), reduzidos AO TAMANHO DA TELA e desenhados num `<canvas>` no fundo do shell (`data-slot="wallpaper-canvas"`, z-0), com teto de 15 FPS e orçamento de 200 ms por frame.
- Se a máquina não acompanhar (só CPU, animação enorme) ou não houver WebCodecs, mostra o primeiro frame reduzido (estático) em vez de travar. Fotos estáticas seguem no background CSS.
- Canvas dimensionado pela janela (devicePixelRatio), reescala no resize; bitmap do frame fechado após desenhar; worker encerrado no cleanup.
- Bug corrigido: o canvas iniciava o player só na montagem (`ref`), então uma nova foto da rotação continuava tocando a primeira animação. Agora é um `createEffect` por foto (reinicia e encerra o worker anterior).
- A foto animada NÃO é mais pintada como background CSS por baixo do canvas (`applyDom` e `shell.tsx` a excluem), que era o que ainda decodificava em resolução total e travava.
- Bug corrigido: a raiz do shell ficava SEM fundo base enquanto uma foto animada estava ativa (`bg-deep` só com "sem wallpaper"), então a cada troca animada↔estática o fundo sumia e voltava. Agora há fundo base sempre que não há background CSS; `applyDom` também limpa o atributo de transição antigo ao entrar numa animada.
- `animation` é um signal (reativo). Teste: `wallpaper-player.test.ts` (2 pass). tsc limpo; app shell+settings 722 pass / 0 fail.

## Rotação recursiva + janela transparente (2026-12-08)
- Rotação de wallpaper agora varre RECURSIVAMENTE: qualquer pasta com subpastas (ex.: `/mnt/.../tezaum`, 206k imagens) é percorrida por inteiro.
  - `wallpaper-order.ts`: `collectWallpapers(folders, readdir, {maxEntries})` (pilha iterativa, ignora ocultos, pula link de diretório para não loopar, cap 1M) + `isWallpaper`; `pickWallpaper(entries, order, cursor)` com cursor para "name"/"animated-first" realmente rotacionarem (antes sempre pegava o primeiro).
  - `app.ts`: `AppNextWallpaper` usa `collectWallpapers(folders, readdir withFileTypes)`; cursor global resetado quando as pastas mudam.
  - Testes: 12 pass (walk aninhado, pasta inexistente, ocultos, cap, cursor, animadas, cache).
- Varredura UMA vez só, salva em cache (`configHome()/wallpaper-cache.json`): `encodeWallpaperCache`/`decodeWallpaperCache` (pastas uma vez, cada entrada como `[índice, nome]`), `readWallpaperCache` (memória → disco, invalida se as pastas mudaram), `scanWallpapers` (uma varredura por vez; grava o cache). Troca de foto lê o cache; só re-escaneia quando o conjunto de pastas muda (no `AppSetWallpaperSettings`).
- Janela TRANSPARENTE ao desktop: `transparent: true` + `backgroundColor #00000000` quando a opacidade da janela < 100 (`windows/appearance.ts` e `windows/early.ts`), novo RPC `AppWindowOpacity`/`AppSetWindowOpacity`, chave `windowOpacity` no store, slider "Transparência da janela" em Aparência com botão "Reiniciar janela". `setBackgroundColor` não repinta janela transparente.
  - Funciona em X11, Windows e macOS; Wayland não compõe transparência arbitrária (a janela fica opaca) — é limitação do compositor, não do app.
- Verificação: `tsc --build` (app) + `tsc --noEmit` (desktop) = 0 erros; desktop 488 pass / 1 skip / 0 fail; app shell+settings 720 pass / 0 fail.

## Docs
- `docs/agent-sources/` — notas sobre agentes de terceiros (hunters-sec, FerroxLabs, sudotsu-opend-ai,
  Twigpine-zero, menkurage-Unleashed, BitJacker-uncensored-coder, lordon1a, kzheart) + INDEX/MODELOS.
- `docs/agents/` (novo) — esta seção.
- Vendor de fontes em `vendor/agent-sources/` (Unleashed, opend-ai, zero, uncensored-coder, ...).
## MCPs de análise/engenharia + bateria de qualidade + build (2026-12-10)

### MCPs source-only novos (integrados e testados)
- `dev-intel` (14 tools): read-only no projeto; escrita só em `$MAKAICODE_DATA_DIR/dev-intel/`; diagnósticos rodam rg/git/ruff/pyright/biome/eslint/tsc/semgrep quando presentes; `dev_fix_preview` só diff (não aplica); learning `confirmed` exige evidência. selftest `fails=0` (6 PASS).
- `eng-tools` (5 tools): registro curado + detecção de ferramentas + mapa de capacidades/MCPs + templates de workflow + recomendação tarefa→MCP.
- `gf-gfx` (9 tools): análise gráfica Grand Fantasia read-only (NIF/KF/KFM/SMP/FSM/DDS/BSG); selftest `fails=0` (9 PASS).
- Integração: `catalog.json`, 3 `mcp-index.json` (defaults/runtime makai/runtime makai_coder), knowledge selector/INDEX/mcp-contextual (distribuído + runtime), `build.ts`/`build-node.ts` empacotam `assets/mcps`, `bootstrap.syncMcps()` instala em `DATA/mcps`. `.gitignore` whitelista; `bunfig.toml` ignora `**/assets/**` nos testes.

### MCP Intelligence (progressive discovery)
- `packages/core/src/mcp/intelligence.ts` + `intelligence-store.ts`: registry/index lexical (BM25-like) + fallback determinístico, decisões KEEP/ACTIVATE/DEFER/DEACTIVATE/PINNED/REQUIRES_APPROVAL, budget por tokens, isolamento por sessão, métricas.
- Router MCP preservado + tools novas: `mcp_search_tools`, `mcp_get_tool_details`, `mcp_list_active_tools`, `mcp_call_tool`. Testes: 25 pass (engine) + regressão MCP 94 pass.

### Bateria de qualidade / mutação
- `script/analyze.ts` (oxlint + ast-grep ×4 + semgrep via uvx + bugs + todo [+ typecheck por pacote]) com baseline/ratchet; `bun run prebuild` = `analyze:changed:full`.
- Property-based (fast-check) e mutation (Stryker) no alvo `compaction-manifest.ts`: score **100,00%** (343 mortos + 1 timeout / 344 válidos; 21 equivalentes documentados com `// Stryker disable next-line` e motivo; limite `break: 99.9`). Ver: `docs/agents/ANALISE-BATERIA.md`.
- CodeQL em `.github/workflows/codeql.yml` (javascript-typescript, build-mode none, push/PR dev/beta + semanal).

### Build real (2026-12-10)
- `bun script/build-makai.ts --target=linux-x64` → exit 0, 563 s. Artefato `packages/cli/dist/cli-linux-x64/bin/makai` = ELF x86-64, 2,79 GB, `opencode v9.9.9` (rc=0). `assets/mcps` (dev-intel/eng-tools/gf-gfx/port-tools + demais) presentes no dist.
- Sem alvo, `build-makai.ts` tenta linux-arm64 e falha por falta de `assets/opencode2api/linux-arm64/opencode2api` (ambiental, não de código). `--help` pendura (bug 001-help-hang); `--version` responde.

### Projetos vendorizados (docs/opencode2api/projetos/)
- copilot-api, jasonxu-opencode2api, llm-keypool, nvidia-hub, opencode-loophole: clones reais com LICENSE, untracked (9,7 MB, 488 arquivos), sem `.gitmodules`/`.env`. Documentados em `docs/opencode2api/10` e `11`.
