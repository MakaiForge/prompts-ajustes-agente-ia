# Makai — Pendências por fases

Estado: 2026-12-11 (branch `ui-audit-fixes`, sem push do fork)
Fonte: `MAKAI-IMPLEMENTATION-ROADMAP.md`, `MAKAI-IMPLEMENTATION-LOG.md`.

## Já entregue (base real)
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
- [x] A1. Config de sync (`MAKAI_UPDATE_MANIFEST_URL`/config local) + comando `update-center sync/config` (usa manifesto/target por config; `--confirm` para apply).
- [~] A2. Download parcial: Range resume básico + callback de progresso + lock + limpeza de .part em falha SHA256 (falta stream/progresso UI).
- [ ] A3. Verificação de origem forte: assinatura (minisign/cosign/attestation) + política de confiança (pin chave/owner/repo).
- [x] A4. Aplicar pacote zip/tar.gz em target com backup/rollback atômico (`update-center apply/sync --confirm`); sem execução de código do pacote. (destino/config por usuário)
- [ ] A5. Teste real https público + teste falha de hash/interrupção/rollback automático.

## Fase B — Self-update do Makai (binário/app)
- [ ] B1. Manifesto de release do app por OS/arch/canal (stable/beta/dev) com artefatos assinados.
- [ ] B2. Download + verify + swap atômico do binário/app (Linux primeiro; Windows/macOS depois).
- [ ] B3. Rollback de versão anterior + health check pós-update.
- [ ] B4. Política “não atualizar durante tarefa crítica” + confirmação/agenda.

## Fase C — Agent Lab completo (GitHub seguro)
- [~] C1. IPC tipado para ações confirmadas: fetch/pull/push adicionados (confirm obrigatório, sem shell arbitrário). Falta remote-add/UI de confirmação.
- [ ] C2. UI Agent Lab dedicada: status, diff, log, remotes, auth status, ações com confirmação.
- [ ] C3. Fluxo de publicação seletiva: selecionar paths, commit, push explícito, resumo.
- [ ] C4. Tratamento de conflitos/dirty/upstream com mensagens acionáveis (sem auto-merge destrutivo).

## Fase D — UI Electron dedicada (Bootstrap/Update/Agent Lab)
- [ ] D1. Separar telas/rotas próprias (não só abas no onboarding). (pendente)
- [ ] D2. Bootstrap Center: scan/install/verify/reparo com progresso real por evento (sem barra falsa).
- [~] D3. Update Center: check/download/verify/apply/rollback existe no CLI/serviço; falta UI de ação/progresso real.
- [~] D4. Agent Lab: estado real + IPC fetch/pull/push pronto; falta UI de ações confirmadas/histórico.
- [ ] D5. Paridade CLI/TUI: mesmas operações e códigos de saída.

## Fase E — Distribuição/CI/testes
- [ ] E1. CI: build/test/typecheck + geração de manifesto + SHA256 + assinatura.
- [ ] E2. Publicação de releases/assets (GitHub Releases) por canal/OS/arch.
- [ ] E3. Teste instalação limpa (Linux) e upgrade real.
- [ ] E4. Teste Windows/macOS (runtime/setup/update paths próprios).
- [ ] E5. E2E MCP/Bootstrap/Update em ambiente limpo.

## Fase F — Higiene/segurança operacional
- [~] F1. `.gitignore` reforçado para segredos/keys/env; `dist/` e `assets/mcps/**` já cobertos (restam backups/zips rastreados históricos).
- [x] F2. `scripts/check-secrets.sh` (scan padrões óbvios; sem imprimir segredo).
- [~] F3. Fluxos novos não imprimem token; falta redaction global/auditoria completa.
- [x] F4. Documentado em `docs/development/AGENT-KNOWLEDGE-UPDATE-FLOW.md` e `github-ops.md`.

## Decisões necessárias do usuário
- [ ] Push do fork: qual remote/repo/visibilidade e quando.
- [ ] Assinatura: minisign, cosign ou GitHub attestation; onde guardar chave pública.
- [ ] Auto-sync: manual, ao iniciar, ou agendado; qual manifesto/URL padrão.
- [ ] Escopo de self-update: só prompts/knowledge/runtimes ou também binário/app.
