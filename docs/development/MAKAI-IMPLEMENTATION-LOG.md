# MAKAI IMPLEMENTATION LOG

## 2026-12-11 — Baseline de auditoria (somente leitura)
- Branch: `ui-audit-fixes`
- HEAD: `0d23f7f fix(mcp-python): tornar setup rastreável e preferir script corrigido`
- Estado git: working tree limpo; sem remotes configurados (`git remote -v` vazio).
- Commits relevantes recentes: `0d23f7f`, `9777af2`, `e0889f7`, `7b0104c`, `5fcc19f`.
- Achados-chave:
  - Bootstrap real existe (`packages/cli/src/bootstrap.ts`) com scan/install/verify, state/progress, handlers CLI e IPC desktop.
  - MCP Python: root cause corrigida em source (setup uv-managed CPython 3.10). Cópia rastreada adicionada (`packages/cli/assets/scripts/mcp-python-setup.sh`); asset `packages/cli/assets/mcps/**` é gitignored e contém cópia local modificada.
  - Onboarding tem 3 abas (Bootstrap/Update Servers/Agent Lab) mas Update/Agent Lab são informativos, sem backend real.
  - `updater.ts` bloqueia update Makai por padrão sem `MAKAI_UPDATE_URL`.
  - Não existe Agent Lab Git/sync service.
  - Sem evidência de testes automatizados dedicados para bootstrap/runtime python/onboarding.
- Segurança: token GitHub exposto no chat NÃO foi usado/persistido/commitado.

## 2026-12-11 — Execução DOC/controle (incremental)
- Tarefa selecionada: FASE 0 (DOC-001/002/003) — criar mecanismo de controle antes de novas implementações.
- Dependências: nenhuma; sem decisões externas.
- Alterações realizadas:
  - Criado `docs/development/MAKAI-IMPLEMENTATION-ROADMAP.md` (baseline + fases/tarefas/IDs/estados).
  - Criado `docs/development/MAKAI-IMPLEMENTATION-DECISIONS.md` (DEC-001..DEC-023).
  - Criado `docs/development/MAKAI-IMPLEMENTATION-LOG.md` (este log).
- Testes executados:
  - `git branch --show-current`, `git status --short`, `git log --oneline -5`, `git remote -v` (estado real confirmado).
  - Verificação de existência/conteúdo dos 3 documentos criados.
  - Sem testes de runtime (nenhum código executável alterado nesta execução).
- Resultado:
  - DOC-001 DONE
  - DOC-002 DONE
  - DOC-003 DONE
- Bloqueios/decisões pendentes:
  - GIT-010 (auth GitHub segura) — decisão do usuário.
  - Fonte de distribuição de artefatos/runtimes e política Agent Lab remota — decisão do usuário.
  - TEST-002/TEST-004 dependem de ambiente/rede/instalação limpa.
- Próxima tarefa recomendada (pequena, sem decisão externa):
  - RUNTIME-002 + TEST-003: garantir que o setup rastreado do MCP Python seja incluído no build/dist (inspecionar `packages/cli/script/build.ts` para `assets/scripts` e validar presença em dist; ajustar só se faltar), depois rodar build linux-x64 direcionado/inspeção de artefato. Se build completo for pesado, ao menos validar cópia de assets e registrar evidência.

## 2026-12-11 — Execução RUNTIME-002 / RUNTIME-003 / TEST-003
- Tarefa selecionada: RUNTIME-002 + TEST-003, depois RUNTIME-003 (recomendadas pelo roadmap; sem decisão externa).
- Alterações:
  - `packages/cli/script/build.ts`: stage de bootstrap agora copia `assets/mcp/` inteiro (não só `catalog.json`), garantindo inclusão de `python-runtime.json`.
  - `packages/cli/src/commands/handlers/doctor.ts`: adiciona checks reais de `uv`, `mcp-python` setup, `venv` Python 3.10 e `linux-mcp-server`.
- Testes/evidência:
  - `bash -n` já validado para setup script (execução anterior).
  - `bun run src/index.ts doctor` (packages/cli) => saída real mostrou: `uv ok /home/cas/.local/bin/uv`, `mcp_python_setup ok .../mcp-python-setup.sh`, `mcp_python_venv ok 3.10.22 .../venv/bin/python`, `mcp_linux_server ok .../linux-mcp-server`.
  - Build linux-x64: `OPENCODE_CHANNEL=dev OPENCODE_VERSION=0.0.0-dev OPENCODE_TARGET=linux-x64 bun run --cwd packages/cli script/build.ts --skip-install` (OK). Dist verificado: `dist/cli-linux-x64/assets/scripts/mcp-python-setup.sh` e `dist/cli-linux-x64/assets/mcp/python-runtime.json` presentes e idênticos ao source.
- Resultado:
  - TEST-003 = DONE (evidência de build+dist).
  - RUNTIME-002 = TESTING (build/dist ok; falta instalação limpa).
  - RUNTIME-003 = TESTING (doctor validado em ambiente com runtime; falta cenário sem runtime/Windows).
  - TEST-001 = TESTING (doctor smoke ok; falta smoke `bootstrap python`).
- Bloqueios:
  - TEST-002 E2E handshake MCP linux depende de execução real controlada no ambiente alvo.
  - Instalação limpa não executada.
- Próxima tarefa recomendada:
  - RUNTIME-003 completar teste de cenário "sem runtime" (simulação segura por env/path) ou avançar para RUNTIME-014 (manifesto consumido) / RUNTIME-010 (contrato RuntimeManager). Alternativa prática: executar smoke `makai bootstrap python` (idempotente) e registrar evidência; depois definir contrato mínimo de estado do runtime.

## 2026-12-11 — Smoke bootstrap python
- Comando: `bun run src/index.ts bootstrap python` (packages/cli)
- Resultado: `setup ok`, `uv /home/cas/.local/bin/uv`, `venv_python ok 3.10.22 x86_64`, `ok mcp-python-runtime pronto`.
- Efeito: TEST-001 ganhou evidência adicional; RUNTIME-001/002 confirmados idempotentes no ambiente atual.

## 2026-12-11 — TEST-002 handshake MCP linux
- Comando (stdio MCP, controlado): `initialize` JSON-RPC enviado para `/home/cas/.local/share/makai/mcps/mcp-python/bin/linux-mcp` com timeout.
- Resultado: resposta `result` com `serverInfo.name=linux-mcp-server`, `version=1.7.0`, capabilities/tools presentes.
- Efeito: TEST-002 = DONE (handshake local comprovado). RUNTIME-001 = DONE (critérios atendidos neste ambiente Linux x86_64).
- Limitação: não valida instalação limpa/rede/Windows.

## 2026-12-11 — Smoke bootstrap status / doctor missing-runtime
- `bootstrap status`: mostrou recursos ok + `uv ok` + `mcp_python_venv 3.10.22 ok`.
- `doctor` com `MAKAICODE_DATA_DIR=/tmp/makai-empty` (ambiente sem state): bootstrap de primeiro boot rodou (comportamento esperado do entrypoint), doctor reportou `mcp_python_venv missing ...` enquanto preparo background estava em andamento. Evidência de detecção de runtime ausente.
- Limpeza: diretórios temporários em /tmp (não persistentes).

## 2026-12-11 — RuntimeManager mínimo (MCP Python)
- Tarefa: RUNTIME-010/012/014 (mínimo, sem decisão externa).
- Alterações:
  - `packages/cli/src/services/mcp-python-runtime.ts`: resolve estado do runtime (manifest + uv + venv 3.10 + linux-mcp-server), persiste `state/runtimes.json`.
  - `doctor.ts` e `bootstrap/status.ts`: usam resolver compartilhado.
  - `bootstrap.ts`: registra `mcp-python-runtime` no state após preparo.
- Testes:
  - `bun run src/index.ts doctor` => `mcp_python_runtime ok ok`.
  - `bun run src/index.ts bootstrap status` => `ok resource mcp_python_runtime ok`.
- Estado: RUNTIME-010/011/012/014 = TESTING (mínimo funcional local). Falta instalação limpa, Windows, schema formal.

## 2026-12-11 — Agent Lab Git local (read-only mínimo)
- Tarefa: LAB-001/GIT-001 (início mínimo, read-only, sem push/fetch/write).
- Alterações:
  - `packages/cli/src/commands/commands.ts`: adiciona `agent-lab status`.
  - `packages/cli/src/commands/handlers/agent-lab/status.ts`: status git read-only (branch/head/remotes/dirty) + presença knowledge/AGENTS.
  - `packages/cli/src/index.ts`: registra handler.
- Teste:
  - `bun run src/index.ts agent-lab status` => mostrou repo/branch/head/dirty/remotes/knowledge reais.
- Limitações: sem serviço compartilhado separado, sem log/diff, sem UI/IPC, sem operações de escrita.

## 2026-12-11 — GIT-001 serviço read-only + log/diff
- Alterações:
  - `packages/cli/src/services/agent-lab.ts`: serviço read-only (status/log/diff-stat).
  - `agent-lab status`: flags `--log --diff`, usa serviço compartilhado.
- Teste: `bun run src/index.ts agent-lab status --cwd <repo> --log --diff` OK.
- Limitação: read-only; sem JSON; sem fetch/pull/push.

## 2026-12-11 — UPD-001 schema de manifesto (contrato)
- Criados `docs/development/schemas/makai-release-manifest.schema.json` e exemplo.
- Validação: JSON parse + checks básicos obrigatórios OK (python stdlib). `jsonschema` não instalado no ambiente para validação completa.
- Escopo: apenas contrato/documentação; sem download/install engine.

## 2026-12-11 — GIT-003 detecção dirty/conflicts/upstream
- `services/agent-lab.ts`: adiciona `conflicts`, `upstream`, `ahead/behind`.
- `agent-lab status`: exibe conflitos/upstream/ahead-behind.
- Teste: `--json` mostrou `conflicts: []`, `dirtyCount`, sem upstream (repo local sem remote).
- Falta: aplicar guards em operações de escrita (ainda não implementadas).

## 2026-12-11 — UPD-001 validador de manifesto (read-only)
- `services/release-manifest.ts`: validação básica de manifesto (schemaVersion/canal/arch/os/sha256/size).
- `makai update-center validate-manifest <file>`: comando read-only.
- Teste: exemplo válido => OK; objeto inválido => erros.

## 2026-12-11 — UPD-002 check local (sem download)
- `services/release-manifest.ts`: selectCompatibleArtifact/compareVersions/checkUpdateFromManifest.
- `makai update-center check <file> --current --os --arch` (read-only).
- Teste: exemplo dev => updateAvailable true, artifact compatível linux/x64.
- Falta: fetch remoto, canais, assinatura, política MAKAI_UPDATE_URL.

## 2026-12-11 — UPD-002 fonte URL/file/env (read-only)
- `update-center check`: aceita arquivo posicional opcional, `--url` (file:// ou https://) ou `MAKAI_UPDATE_MANIFEST_URL`; sem download/install.
- `release-manifest.ts`: `fetchReleaseManifest(url, timeout)`.
- Testes:
  - `check --url file://...example.json --current 0.0.0-dev --os linux --arch x64` => `updateAvailable:true`.
  - `check <file> --current 3.10.22` => `comparison:0`, `updateAvailable:false`.
  - `check` sem fonte => mensagem clara + exit code 1.
- Limitação: fetch https real não testado (sem endpoint); sem assinatura/verificação de origem.

## 2026-12-11 — Contrato JSON bootstrap status
- `makai bootstrap status --json` retorna estado estruturado (state/progress/resources/pythonRuntime) para consumo futuro por IPC/UI.
- Testes: `--json` OK (campos presentes); saída texto inalterada.

## 2026-12-11 — GIT-003 guards read-only
- `services/agent-lab.ts`: `guards.safeForLocalWrite/safeForPush/issues`.
- `agent-lab status`: expõe guards no texto/JSON.
- Teste: repo dirty sem origin/upstream => `safeForPush:false`, issues claras.

## 2026-12-11 — GIT-002 branch-create local seguro (mínimo)
- `services/agent-lab.ts`: `createLocalBranch()` (valida nome, exige confirm, bloqueia conflitos/não-repo).
- `makai agent-lab branch-create <name> --confirm [--cwd] [--checkout]` (sem push/remote).
- Testes (repo temp /tmp): sem `--confirm` => erro; com `--confirm` => branch criada; nome inválido => erro; repo com conflito => bloqueado.
- Limitações: sem commit/init; dirty não bloqueia criação de branch (apenas conflito).

## 2026-12-11 — GIT-002 commit local seguro (mínimo)
- `services/agent-lab.ts`: `commitLocal()` (confirm obrigatório, mensagem obrigatória, bloqueia conflitos, bloqueia sem staged salvo --all explícito).
- `makai agent-lab commit <message> --confirm [--all] [--cwd]` (sem push/amend).
- Testes (repo temp /tmp): sem confirm bloqueado; commit staged ok; mensagem vazia bloqueada; sem staged bloqueado; --all explícito ok.

## 2026-12-11 — GIT-002 init local seguro
- `makai agent-lab init --confirm [--cwd]` (sem remote).
- Testes temp dir: sem confirm bloqueia; init ok; re-init bloqueado.

## 2026-12-11 — CORE-001 contrato de eventos/operação (mínimo)
- `packages/cli/src/services/operation-events.ts`: tipos compartilhados `OperationEvent/OperationState` + `makeOperationEvent()`.
- Smoke: import bun ok, percent calculado.
- Limitação: ainda não integrado ao bootstrap/updater/agent-lab/UI (aditivo, sem quebrar fluxo existente).

## 2026-12-11 — doctor --json (contrato)
- `makai doctor --json` retorna report estruturado (bootstrap/opencode2api/pythonRuntime/agentLab/lines).
- Smoke: --json ok; texto preservado.

## 2026-12-11 — CORE-002 IPC read-only (desktop)
- `packages/desktop/src/shared/ipc-rpc/app.ts`: adiciona `AppAgentLabStatus` (cwd opcional) e `AppDoctorStatus`.
- `packages/desktop/src/main/ipc-handlers/app.ts`: handlers chamam CLI (`agent-lab status --json`, `doctor --json`) e retornam JSON parseado (null em falha).
- Teste: `bun run --cwd packages/desktop typecheck` => 1 erro pré-existente não relacionado (`packages/app/src/shell/notifications/notification.tsx` TS2322 "warning"), sem erros nos arquivos alterados.
- Limitação: sem consumidor UI/preload novo; read-only.

## 2026-12-11 — UPD-003/UPD-004 motor mínimo download+verify+apply+rollback (local)
- Implementado `packages/cli/src/services/update-service.ts`: loadManifest(file/file://https), downloadArtifact (file:///https/local), SHA256+size verify, staging, extract zip/tar.gz, atomic replace com backup, estado em `state/update-state.json`, rollback.
- CLI: `update-center status/download/apply/rollback` (+ wiring em `commands.ts`/`index.ts`/handlers).
- Guardas: `apply/rollback` exigem `--confirm`; sem target/manifest => erro claro.
- Teste real (isolado `MAKAICODE_DATA_DIR=/tmp/makai-upd-test/data`): manifest local + zip file:// => download ok (sha256/size match), apply ok (target recebeu hello.txt), apply v2 ok com backup, rollback ok (restaurou hello v1), confirm guard ok.
- Limitações: sem assinatura/origem confiável (só sha256 do manifesto); sem retomada; sem apply de binário/app self-update; sem UI; sem fetch https real testado nesta execução; bootstrap do CLI ainda imprime ruído no stdout.

## 2026-12-11 — GitHub/Agent Lab remoto seguro (mínimo)
- `gh` instalado (pacman, CAS_OS/Arch) e autenticado via token stdin (token não ecoado/persistido em repo).
- Repo criado: `MakaiForge/prompts-ajustes-agente-ia` (private), clone local em `/home/cas/Desktop/prompts-ajustes-agente-ia`, estrutura inicial commitada e pushada (`4eeb419`).
- Agent Lab: addRemote/setRemoteUrl/fetch/pull/push com `--confirm`, validação de remote/url/branch, pull bloqueia dirty, push sem force.
- CLI: `agent-lab remote-add/remote-set-url/fetch/pull/push`.
- Smoke local (bare repo + clone file://): sem confirm bloqueado; fetch ok; pull ok; push ok; add-dup bloqueado.
- Limitações: sem UI; sem listagem GitHub API; sem teste push no fork remoto (fork sem remote por regra).

## 2026-12-11 — UI/IPC wiring real (mínimo)
- IPC desktop: adicionado `AppUpdateCenterStatus` e wired `AppAgentLabStatus/AppDoctorStatus/AppUpdateCenterStatus` em renderer/api/types/platform e app platform type.
- Onboarding (`makai-onboarding.tsx`): abas Update/Agent Lab passaram a consumir status real via platform IPC (fallback seguro) e mostrar ações CLI reais (check/download/apply/rollback/fetch/pull/push).
- Limitações: sem botões de ação destrutiva na UI (apenas leitura/status + comandos explícitos); sem stream de progresso em tempo real; sem tela dedicada separada fora do onboarding.

## 2026-12-11 — Update download fallback GitHub privado (gh auth)
- `update-service.ts`: fallback de download via `gh api repos/.../zipball/<ref>` quando URL GitHub privada falha no fetch (usa auth já configurada; sem token).
- Teste real: manifest do repo `MakaiForge/prompts-ajustes-agente-ia` (privado, pin 4eeb419) baixado/verificado SHA256 via fallback gh (ok).
- Repo prompts: manifesto corrigido para commit pinado + sha256 real; push `4d5f3ae`.

## 2026-12-11 — Fluxo de atualização agent/knowledge
- Documentado `docs/development/AGENT-KNOWLEDGE-UPDATE-FLOW.md` (backup zip local, teste, delete zip, doc, commit seletivo, sem segredo).
- `github-ops.md` atualizado com estado de auth (`gh` configurado) e fluxo de atualização.
- Repo prompts recebeu `docs/AGENT-KNOWLEDGE-UPDATE-FLOW.md` (push `d1ddcc6`).

## 2026-12-11 — Sync config + higiene
- `update-center config/sync`: config persistida em `state/update-config.json` (manifestUrl/target/channel/autoSync) com env override; sync check/apply com `--confirm`.
- `update-service`: resume básico (Range/.part), lock anti-concorrência, cleanup de .part em falha SHA256.
- Higiene: `.gitignore` reforçado; `scripts/check-secrets.sh` adicionado.
- Smoke: config write/read ok; apply via config/manifest local ok (target /tmp isolado).

## 2026-12-11 — IPC ações Agent Lab confirmadas
- IPC tipado: `AppAgentLabFetch/Pull/Push` (confirm obrigatório, sem shell arbitrário).
- Wiring desktop main+renderer+app platform.
- Pendente: UI botões de confirmação/histórico; remote-add IPC.

## 2026-12-11 — Check updates (UI/CLI) + decisões
- Repo prompts público (MakaiForge/prompts-ajustes-agente-ia). Sem Mac (Linux/Windows only).
- `update-center config`: default manifest público (prompts-ajustes-agente-ia raw). `check` usa config/env/default.
- Desktop/App: IPC `AppUpdateCenterCheck` (CLI check) + botão "Verificar atualizações" em Configurações (read-only; download/apply via CLI --confirm).
- `scripts/check-secrets.sh`: ignora test/fixtures para reduzir falso positivo; ok.

## 2026-12-11 — Build sem MCPs embutidos por padrão
- `packages/cli/script/build.ts`: padrão agora **não** embute `assets/mcps` (pesado). Use `--include-mcps` para build offline/legado.
- Motivo: binário menor; MCPs/ferramentas baixados sob demanda via manifesto/download.
- Repo prompts público atualizado com estrutura real (agents/commands/skills/knowledge/AGENTS.md/docs/manifests).

## 2026-12-11 — Fechamento (máximo possível neste ambiente)
- Bootstrap: merge catálogo remoto público + install release-pack (manifestUrl/artifactId/target) + emerge/gentoo; build default sem mcps embutidos.
- Update: `apply-pack` seletivo para ~/.config/makai (backup, confirm); IPC/UI botão aplicar pack.
- Repo público `MakaiForge/prompts-ajustes-agente-ia`: releases `v0.0.2` (prompts-pack x64 linux/windows) e `components-v0.0.1` (15+3 packs MCP). Catalogo `manifests/packs/catalog.json`.
- Smoke: apply-pack real ok (baixou release, verificou SHA256, copiou dirs selecionados, backup criado).
- Não feito por bloqueio real: assinatura (sem chave privada), upload de packs gigantes (grandfantasia/computer/rea-mcp), self-update binário completo/CI/Windows real, push do fork.
