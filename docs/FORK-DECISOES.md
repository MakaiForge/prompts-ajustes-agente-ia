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

## Pendências conhecidas

- Empacotar binários/artefatos reais de todos MCPs do fork (com licença/checksum/OS-arch).
- UI desktop/TUI de progresso do bootstrap em tempo real (retry por componente).
- Merge de provider opencode2api robusto para JSONC complexo + consentimento UX.
- Portabilizar paths absolutos legados em `.opencode/opencode.jsonc`.
- Inventário completo (URLs+sha256+licenças+tamanhos) para áudio/modelos/MCPs.
- Updater/canal de release do fork com checksums/assinatura.
- E2E em VM limpa Linux/Windows.
- Resolver `iroh-darwin-x64` quando upstream publicar versão compatível.
