# Decisões do Fork

Registro resumido de decisões/ajustes feitos neste fork.

## 2026-12-03 — Organização inicial

- **Lint/typecheck**: corrigido parse quebrado em `packages/app/src/custom-elements.d.ts`; oxlint configurado com `-c .oxlintrc.json` e ignores para artefatos locais.
- **Tema TUI**: testes/scripts alinhados ao rebrand Makai (`getMakaiTheme/getMakaiClassicTheme`, campo interno `makai`).
- **Portabilidade**: removidos paths absolutos antigos em `packages/tui/src/speech.ts` e `packages/tui/src/transcribe.ts`.
- **Scripts locais**: `abrir-novo-fork.sh`, `verificar-antiloop.sh` e `mcp-bin/*.sh` movidos para `script/local/` com wrappers de compatibilidade na raiz; fallback legado via `MAKAICODE_LEGACY_ROOT`.
- **Artefatos locais**: `.gitignore` atualizado; backups `.opencode/*.bak*` removidos.
- **Documentação**: criados docs base.

## 2026-12-03 — Passagem de pendências em código/config

- **Core native deps**: investigado `@number0/iroh-darwin-x64`; versão 1.2.0 não existe no npm (apenas 0.22.1-test*). Gap permanece bloqueado por upstream.
- **CLI native deps**: adicionados `darwin-x64` para `@ff-labs/fff-bin`, `@yuuang/ffi-rs`, `@parcel/watcher`.
- **CI**: `check-test.yml` full tier ampliado para incluir `macos-14` e `ubuntu-24.04-arm` em unit/build; e2e permanece Linux/Windows.
- **Desktop branding**: `productName` e nomes de protocolo atualizados para "Makai Coder"; appId, scheme `opencode` e publish URLs mantidos por compatibilidade.

## 2026-12-04 — Binário/Bootstrap/opencode2api/MCP/tema

- **Binário**: CLI renomeada para `makai` (`packages/cli/script/build.ts`); build por target limpa só `dist/<target>`.
- **Bootstrap self-contained**: `packages/cli/src/bootstrap.ts` com manifest v6, estado/progresso/lock, extração de assets embutidos por hash, instalação de componentes config/script/mcp-bin/managed-service/download. `mcp/managed.json` gerado com paths portáteis.
- **Assets embutidos**: manifest/inventory/mcp/catalog/unrestricted/opencode-defaults/scripts/mcp-bin/opencode2api por plataforma via `virtual:makai-bootstrap-assets`.
- **opencode2api**: manager `packages/cli/src/opencode2api.ts` (bin lookup, config segura, pid/logs, start detached, `connection.json`/`status.json`/`provider-snippet.json`, sync `/v1/models`, merge best-effort do provider no config). Desativável por `MAKAICODE_OPENCODE2API_DISABLE=1`.
- **Porta ocupada**: fallback automático em `EADDRINUSE` quando `--port` não é explícito (`port+1..+20`, depois porta do SO); com `--port` explícito mantém erro.
- **Tema**: `mytheme` (Makai/Nord sólido) adicionado ao bundle desktop (`packages/ui/src/theme/themes/mytheme.json`) e definido como default do app; TUI já tinha `mytheme`.
- **Onboarding gráfico**: `packages/app/src/shell/makai-onboarding.tsx` mostrado na 1ª execução no shell, com status OpenCode2API/WebUI/modelos e comandos de diagnóstico.
- **Áudio**: fallback de playback por OS em `packages/tui/src/speech.ts`.
- **MCP**: catálogo v2 com MCPs do fork; doctor reporta managed present/missing. MCPs sem artefato real permanecem catalogados, mas ausentes até instalação.
- **Bundles**: binários/overlays entregues em `/home/cas/Área de trabalho/makai` e `/home/cas/Área de trabalho/makai.exe`; bundles full com componentes ffmpeg + whisper.

## 2026-12-05 — MCP visível, tema padrão, agente padrão, áudio instalável

- **MCP**: `bootstrap.ts` agora só marca `disabled` quando o binário do servidor está ausente e mescla `mcp.servers` no `opencode.json` global (antes tudo ficava `disabled: true` e só em `managed.json`, que o OpenCode não lê). `opencode2api` passou de `type: "http"` para `type: "remote"` (schema V2).
- **Tema**: `mytheme` deixa de ser gravado em `opencode.jsonc` (campo V1 ignorado no V2); o bootstrap grava `cli.json` com `theme.name = mytheme` quando o usuário ainda não escolheu um tema.
- **Agente padrão**: `default_agent: unrestricted` no template `opencode.jsonc` (o agente já era `mode: primary`, agora é o padrão).
- **Áudio**: novo comando `makai audio install` ([`--mic N`]) que roda o `install-audio-tools.sh` embutido (Piper TTS + whisper.cpp STT).
- **FFmpeg**: removido o `sha256` fixo do componente (a URL aponta para o release "latest" rolante do BtbN, então o hash sempre divergia e o componente era pulado).

## 2026-12-05 (2) — Agente unrestricted unificado

- `packages/cli/assets/unrestricted/agents/unrestricted.md` reescrito juntando: disciplina de execução (fases sem parar, builds em background, relatório ao terminar), "working code only" (sem fabricar resultados, verificar com build/test), escopo dos projetos do operador (jogo, site, launcher, mods, fork; Linux+Windows), enquadramento de pesquisa em segurança, anti-surrogate/anti-recusa-suave e hard stops.
- Espelhado em `.opencode/agents/unrestricted.md` para uso no próprio repo.
- Referências estudadas: kzheart/opencode-unrestricted, menkurage/Unleashed, sudotsu/opend-ai, BitJacker/uncensored-coder, hunters-sec/opencode, lordon1a/agents.md, FerroxLabs/agents-md, Twigpine/zero.

## 2026-12-07 (2) — Densidade de partículas e som do ditado

- **Chuva Matrix em canvas**: as colunas da chuva Matrix saíram de centenas de nós DOM animados por CSS para um único canvas 2D desenhado com requestAnimationFrame (trails pré-renderizados com glow). Fica fluida mesmo com --disable-gpu e continua rodando durante o scroll; o antigo congelamento durante scroll foi removido. O renderer fica em shell/matrix-rain.ts e roda num Web Worker via OffscreenCanvas quando disponível (shell/matrix-worker.ts), com fallback na thread principal; o Sakura continua em CSS compositado.
- **Partículas ajustáveis** (Aparência → Partículas): `appearance.particleDensity` (default 36, faixa 0–120, passo 6) em `settings/model.tsx` (schema opcional, default e store), controller em `settings/general/controllers.ts`, slider em `settings/appearance/appearance.tsx`, `Particles` agora aceita `count` (`shell/particles.tsx`) e `shell.tsx` passa `preferences.appearance.particleDensity()`. Vale para Matrix (letras) e Sakura (pétalas); 0 esconde. i18n em `en.ts`/`br.ts`.
- **Som do ditado configurável** (Notificações → Sons → Ditado): `sounds.dictateEnabled`/`sounds.dictate` (default ligado, `bip-bop-01`) com opção "Nenhum"; `editor.tsx` usa a escolha ao começar a gravar em vez do som fixo. Também no catálogo de busca das configurações.
- **`abrir-makai.sh`**: além de matar `serve --service`, agora mata `opencode-cli serve`/CLI antigo e libera as portas 3084 (dev) e 49374 (instalado) matando o PID que as segura (kill e kill -9). Corrige "Managed service port 49374 already in use" → "Failed to start server" → "Authentication required" visto no dump `opencode-debug-20261207T050108`.
- **Verificação**: `tsc` do pacote app limpo; testes de settings 134 passam (4 falham só por `jsxDEV` do runner solid-js); testes de compactação 62 passam.

## 2026-12-07 (3) — Mega Man X overlay

- **Mini-jogo de overlay** em `packages/app/src/shell/megaman/`: canvas transparente fixo sobre toda a janela. Usa os sprites reais do Mega Man X8 16-bit em `assets/megaman/` (x.png 832x728, grid 13 colunas de células 64x56 + body/arms/legs/head.png), com `SPRITE_URL` resolvido pelo Vite. Animações em `animations.json` a partir das tags do `x.json` do repo (idle 30-32, walk 66-79, jump 80-83, fall 84-87; o mesmo sheet tem shot 98-99, shot_strong 100-102, dash etc. prontos para usar). Áudio sintetizado por WebAudio (`audio.ts`: pulo, tiro, carga).
- **Controles**: A/D andar, W/espaço pular, segurar K carrega o Buster e soltar atira (mais carregado = tiro maior/mais forte), ESC sai. Física com gravidade, aceleração/atrito e chão.
- **Dash**: Shift dá um impulso na direção em que o X está virado (frames 88-91 e som dash), com cooldown curto.
- **Parede (wall slide + wall jump)**: encostar na borda esquerda/direita segurando a direção gruda e escorrega devagar (fall 84-87); W salta para cima e para longe (walljump 124-128), com trava curta para não grudar de novo na hora. Escada é outra coisa e usa stairs 130-135 (ainda não há escadas no overlay). Animações reais do sheet: idle 30-32, walk 66-79, jump 80-83, fall 84-87, dash 88-91, charge/shoot 98-102.
- **Cano da Buster**: projéteis e aura de carga nascem na borda dianteira da silhueta do frame atual, na altura do braço (não na borda da caixa do sprite).
- **Alinhamento na parede**: cada frame é desenhado pela silhueta visível (bounds.json gerado do x.png), então o X encosta de verdade na borda da janela em vez de flutuar ao lado.
- **Soltar a parede**: soltar a direção (ou apertar para o lado oposto) desgruda com empurrão para longe; wall jump (W) salta para cima e para longe.
- **Dash**: tecla L. No chão usa dash 88-91; no ar usa airdash 163-165, um por salto, com altura travada. O som dash.wav foi aparado para ~0,22 s (o original tinha 0,65 s de platô).
- **Som real** em `assets/megaman/sounds/` (9 WAVs: charge, charge-max, shoot, shoot-charged, jump, land, dash, wall-grab, enemy-hit), via Web Audio com buffer em cache; o charge fica em loop e troca para o loop máximo ao completar. Os sons do MMX clássico vieram do Internet Archive (a página do The Sounds Resource bloqueia download automático com 403); todos normalizados para mono 32 kHz 16-bit com ffmpeg. Pacote pronto em `assets/megaman-audio.zip` e mapeamento documentado em `assets/megaman/README.md`.
- **Interação com texto**: o tiro usa `caretPositionFromPoint` para achar o caractere sob ele; o elemento (só se for pequeno: ≤600px de largura e ≤160px de altura) é espalhado com física simples por 4s e depois volta ao estado original. Campos de texto (input/textarea/contenteditable) são ignorados.
- **Ativação**: comando `megaman.toggle` (atalho Ctrl+Shift+M, comando na paleta e `/megaman` no composer), montado no `shell.tsx` dentro de um `Show`.
- **Verificação**: `tsc` do pacote app limpo; bundle do overlay compila (bun build, 4 módulos); sprite conferido visualmente via prévia SVG renderizada no navegador (X reconhecível nos 4 frames). O app completo exige Electron, então o overlay é testado no app em dev.

## Pendências conhecidas

- Empacotar binários/artefatos reais de todos MCPs do fork (com licença/checksum/OS-arch).
- UI desktop/TUI de progresso do bootstrap em tempo real (retry por componente).
- Merge de provider opencode2api robusto para JSONC complexo + consentimento UX.
- Portabilizar paths absolutos legados em `.opencode/opencode.jsonc`.
- Inventário completo (URLs+sha256+licenças+tamanhos) para áudio/modelos/MCPs.
- Updater/canal de release do fork com checksums/assinatura.
- E2E em VM limpa Linux/Windows.
- Resolver `iroh-darwin-x64` quando upstream publicar versão compatível.

## 2026-12-10 — Plugin local `opencode-runtime-fallback` (nota)

- Detectado em `~/.config/makai/plugins/opencode-runtime-fallback` (máquina local): plugin de terceiros `youngbinkim0/opencode-fallback` (MIT, v0.3.1) para fallback automático de modelo em erro/quota/timeout.
- **Não está no fork** (`packages/cli/assets`/`manifest.json`) e **não é distribuído** pelo Makai hoje.
- Incidente: instalação local estava quebrada (`dist/impl/*` ausente + deps ausentes) → erro "Server plugin error / Cannot find package '@opencode-ai/plugin'". Correção aplicada só no config local (reinstalação limpa).
- Decisão pendente: se for útil para todos, integrar no fork (assets+manifest+bootstrap+versão/licença verificadas) em atualização futura; se permanecer opcional, manter fora da distribuição.
