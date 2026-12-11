# Makai — Pendências por fases

Estado: 2026-12-11 (branch `ui-audit-fixes`, sem push do fork)
Fonte: `MAKAI-IMPLEMENTATION-ROADMAP.md`, `MAKAI-IMPLEMENTATION-LOG.md`.

## Já entregue (base real)
- [x] Build padrão sem `assets/mcps` embutidos (`--include-mcps` para legado).
- [x] Bootstrap chama download de packs remotos via catálogo/manifest (`release-pack`, manifestUrl+artifactId+target), com verify SHA256.
- [x] `update-center apply-pack` seletivo para `~/.config/makai` (agents/commands/skills/knowledge/...) com backup e `--confirm`.
- [x] UI Configurações: Verificar atualizações + Aplicar pack (confirmado).
- [x] Catálogo público x64 Linux/Windows (Ubuntu apt, Arch pacman, Fedora dnf, openSUSE zypper, Gentoo emerge, Windows winget) em `manifests/packs/catalog.json`.
- [x] Releases públicos: `v0.0.2` (prompts-pack linux/windows x64) e `components-v0.0.1` (gf-gfx,fork-tools,electron-tools,dev-intel,extras,mcp-python,forge-tools,makai-forger-*,wine-tools,system-tools,web-tools,traducao,evals,code-quality,web-dev,port-tools).
- [x] Runtime MCP Python via uv + CPython 3.10 gerenciado + venv isolado; smoke/doctor/handshake local.
- [x] Manifesto de release (schema + validate/check file/file://https).
- [x] Motor update/download: download + SHA256 + size + staging + apply atômico (zip/tar.gz) + backup + rollback + state (`--confirm`).
- [x] Fallback download GitHub privado via `gh api` (auth local, sem token em arquivo).
- [x] Agent Lab local: status/log/diff/conflicts/guards/init/branch/commit.
- [x] Agent Lab remoto seguro: remote-add/set-url/fetch/pull/push (`--confirm`, validação, pull bloqueia dirty, sem force).
- [x] IPC desktop read-only: AgentLab/Doctor/UpdateCenter status.
- [x] Onboarding UI mostra status real (Agent Lab/Update) + comandos explícitos.
- [x] Repo prompts: `MakaiForge/prompts-ajustes-agente-ia` criado/configurado; manifesto pinado com SHA256.
- [x] Docs: fluxo backup zip/teste/doc/commit seletivo; regra de execução objetiva; github-ops.

## Fase A — Fechar update/download (segurança e robustez)
- [x] A1. Config de sync (`MAKAI_UPDATE_MANIFEST_URL`/config local) + comando `update-center sync/config` (usa manifesto/target por config; `--confirm` para apply). Default público: `prompts-ajustes-agente-ia/manifests/prompts-pack.json`.
- [~] A2. Download parcial: Range resume básico + callback de progresso + lock + limpeza de .part em falha SHA256 (falta stream/progresso UI).
- [ ] A3. Verificação de origem forte: assinatura (minisign/cosign) + chave pública no repo/app; chave privada só com publicador (fora do repo). (sha256+pin já ativo; falta assinatura)
- [x] A4. Aplicar pacote zip/tar.gz em target com backup/rollback atômico (`update-center apply/sync --confirm`); sem execução de código do pacote. (destino/config por usuário)
- [~] A5. Teste real https público ok (release asset GitHub público + download/verificação). Falta teste interrupção/rollback automático dedicado.

## Fase B — Self-update do Makai (binário/app)
- [~] B1. Manifestos base criados (prompts-pack, components-v0.0.1, catalog). Falta release app/binário assinado por canal.
- [~] B2. Download+verify+apply atômico existe para packs/dirs; falta self-update do binário/app em execução (Linux/Windows).
- [ ] B3. Rollback de versão anterior + health check pós-update.
- [ ] B4. Política “não atualizar durante tarefa crítica” + confirmação/agenda.

## Fase C — Agent Lab completo (GitHub seguro)
- [~] C1. IPC tipado para ações confirmadas: fetch/pull/push adicionados (confirm obrigatório, sem shell arbitrário). Falta remote-add/UI de confirmação.
- [~] C2. UI mínima em Configurações/Onboarding com status+ações seguras; telas dedicadas completas despriorizadas por decisão do usuário.
- [ ] C3. Fluxo de publicação seletiva: selecionar paths, commit, push explícito, resumo.
- [ ] C4. Tratamento de conflitos/dirty/upstream com mensagens acionáveis (sem auto-merge destrutivo).

## Fase D — UI Electron dedicada (Bootstrap/Update/Agent Lab)
- [x] D1 (descoped). Usuário decidiu não criar telas Electron completas; manter Bootstrap/Update enxuto (Configurações/Onboarding).
- [ ] D2. Bootstrap Center: scan/install/verify/reparo com progresso real por evento (sem barra falsa).
- [~] D3. Update Center: check/download/verify/apply/rollback existe no CLI/serviço; falta UI de ação/progresso real.
- [~] D4. Estado real + IPC fetch/pull/push pronto; UI mínima (sem tela dedicada completa por decisão do usuário).
- [ ] D5. Paridade CLI/TUI: mesmas operações e códigos de saída.

## Fase E — Distribuição/CI/testes (Linux + Windows; sem Mac)
- [ ] E1. CI: build/test/typecheck + geração de manifesto + SHA256 + assinatura.
- [~] E2. Publicado no repo público: release `v0.0.2` (prompts-pack) e `components-v0.0.1` (15 packs MCP x64). Pendentes: grandfantasia/computer/rea-mcp/tts/opencode2api assets.
- [~] E3. Smoke local Linux ok (download/verify/apply/rollback/apply-pack). Falta instalação limpa completa.
- [ ] E4. Teste Windows (runtime/setup/update paths próprios). (não executado aqui)
- [~] E5. E2E parcial local Linux (bootstrap/download/apply-pack). Falta Windows/ambiente limpo.

## Fase F — Higiene/segurança operacional
- [~] F1. `.gitignore` reforçado para segredos/keys/env; `dist/` e `assets/mcps/**` já cobertos (restam backups/zips rastreados históricos).
- [x] F2. `scripts/check-secrets.sh` (scan padrões óbvios; sem imprimir segredo).
- [~] F3. Fluxos novos não imprimem token; falta redaction global/auditoria completa.
- [x] F4. Documentado em `docs/development/AGENT-KNOWLEDGE-UPDATE-FLOW.md` e `github-ops.md`.

## Decisões (atualizadas)
- [x] Repo prompts/knowledge público: `MakaiForge/prompts-ajustes-agente-ia` (pode baixar/verificar sem chave).
- [x] Sem Mac: Linux + Windows apenas.
- [x] Função de update na UI: “Verificar atualizações” (check/read-only) nas Configurações; download/apply só CLI com `--confirm`.
- [ ] Push do fork: ainda sem remote/push (aguardar pedido explícito).
- [ ] Assinatura: minisign ou cosign recomendado; **chave privada** fica só com o publicador (fora do git); **chave pública** vai no repo/app para verificar. Não usar token no binário.
- [ ] Auto-sync: padrão manual (config suporta `manual|startup`; scheduler ainda não implementado).
- [ ] Self-update: só prompts/knowledge/runtimes por enquanto; binário/app depois (B1-B4).
