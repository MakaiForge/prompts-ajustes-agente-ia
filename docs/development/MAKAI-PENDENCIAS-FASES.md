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
- [ ] A1. Config de sync (`MAKAI_UPDATE_MANIFEST_URL`/config local) + comando `update-center sync` (usa manifesto/target por config; `--confirm` para apply).
- [ ] A2. Download retomável + progresso real (bytes/%, etapa) + lock anti-concorrência.
- [ ] A3. Verificação de origem forte: assinatura (minisign/cosign/attestation) + política de confiança (pin chave/owner/repo).
- [ ] A4. Aplicar pacote de prompts/knowledge no destino Makai (`~/.config/makai`/data) com backup/rollback e sem executar código do pacote.
- [ ] A5. Teste real https público + teste falha de hash/interrupção/rollback automático.

## Fase B — Self-update do Makai (binário/app)
- [ ] B1. Manifesto de release do app por OS/arch/canal (stable/beta/dev) com artefatos assinados.
- [ ] B2. Download + verify + swap atômico do binário/app (Linux primeiro; Windows/macOS depois).
- [ ] B3. Rollback de versão anterior + health check pós-update.
- [ ] B4. Política “não atualizar durante tarefa crítica” + confirmação/agenda.

## Fase C — Agent Lab completo (GitHub seguro)
- [ ] C1. IPC tipado para ações confirmadas: fetch/pull/push/remote-add (sem shell arbitrário).
- [ ] C2. UI Agent Lab dedicada: status, diff, log, remotes, auth status, ações com confirmação.
- [ ] C3. Fluxo de publicação seletiva: selecionar paths, commit, push explícito, resumo.
- [ ] C4. Tratamento de conflitos/dirty/upstream com mensagens acionáveis (sem auto-merge destrutivo).

## Fase D — UI Electron dedicada (Bootstrap/Update/Agent Lab)
- [ ] D1. Separar telas/rotas próprias (não só abas no onboarding).
- [ ] D2. Bootstrap Center: scan/install/verify/reparo com progresso real por evento (sem barra falsa).
- [ ] D3. Update Center: check/download/verify/apply/rollback com progresso e logs.
- [ ] D4. Agent Lab: estado git/knowledge + ações confirmadas + histórico.
- [ ] D5. Paridade CLI/TUI: mesmas operações e códigos de saída.

## Fase E — Distribuição/CI/testes
- [ ] E1. CI: build/test/typecheck + geração de manifesto + SHA256 + assinatura.
- [ ] E2. Publicação de releases/assets (GitHub Releases) por canal/OS/arch.
- [ ] E3. Teste instalação limpa (Linux) e upgrade real.
- [ ] E4. Teste Windows/macOS (runtime/setup/update paths próprios).
- [ ] E5. E2E MCP/Bootstrap/Update em ambiente limpo.

## Fase F — Higiene/segurança operacional
- [ ] F1. Garantir `.gitignore` cobre dist/caches/binários/assets gerados grandes.
- [ ] F2. Varredura de segredos antes de commit/push (token/senha/chave).
- [ ] F3. Logs sem segredo; redaction em CLI/UI.
- [ ] F4. Política de backup local antes de sync/apply de knowledge/agent.

## Decisões necessárias do usuário
- [ ] Push do fork: qual remote/repo/visibilidade e quando.
- [ ] Assinatura: minisign, cosign ou GitHub attestation; onde guardar chave pública.
- [ ] Auto-sync: manual, ao iniciar, ou agendado; qual manifesto/URL padrão.
- [ ] Escopo de self-update: só prompts/knowledge/runtimes ou também binário/app.
