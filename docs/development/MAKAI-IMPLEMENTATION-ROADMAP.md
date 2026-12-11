# MAKAI IMPLEMENTATION ROADMAP

Fonte oficial de verdade para implementação incremental do Makai (Bootstrap, Runtime/Update, Agent Lab, UI).

## Regras de controle
- Estados: `TODO | IN_PROGRESS | BLOCKED | TESTING | DONE`.
- `DONE` somente com implementação + testes aprovados + evidência.
- Não marcar tarefas não testadas como concluídas.
- Uma tarefa pequena por execução; atualizar roadmap/log ao final.
- Não usar/persistir tokens/segredos encontrados em mensagens.
- Não alterar remotes/push sem autorização explícita.

## Baseline (auditoria 2026-12-11, branch `ui-audit-fixes`, HEAD `0d23f7f`)
- Bootstrap real existe (`packages/cli/src/bootstrap.ts`) com scan/install/verify, state/progresso em `<data>/state/`, CLI `bootstrap run/status/python`, integração startup.
- Updater (`packages/cli/src/services/updater.ts`) bloqueado por padrão sem `MAKAI_UPDATE_URL` ("download and reinstall"); sem manifesto/hash/rollback de runtimes.
- Agent Lab Git: não implementado (somente aba informativa em `packages/app/src/shell/makai-onboarding.tsx`).
- "Update Servers" / "Agent Lab": abas UI no onboarding, sem backend de operações.
- MCP Python: causa raiz corrigida no source (setup uv-managed CPython 3.10). Asset ignorado `packages/cli/assets/mcps/**` foi modificado localmente; cópia rastreada adicionada em `packages/cli/assets/scripts/mcp-python-setup.sh`. Sem E2E real de download/MCP handshake.
- Sem remotes git configurados. Working tree limpo no momento da auditoria (exceto risco de divergência asset ignorado).

## FASE 0 — Controle
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| DOC-001 | Criar roadmap oficial | DONE | P0 | - | `docs/development/MAKAI-IMPLEMENTATION-ROADMAP.md` | Criar checklist/fases/IDs | Verificar arquivo existe e contém fases/IDs | Roadmap presente com tarefas rastreáveis | arquivo criado nesta execução | manter atualizado | working tree |
| DOC-002 | Criar registro de decisões | DONE | P0 | - | `docs/development/MAKAI-IMPLEMENTATION-DECISIONS.md` | Registrar decisões iniciais | Verificar arquivo/conteúdo | Decisões iniciais registradas | arquivo criado | revisar quando houver decisão nova | working tree |
| DOC-003 | Criar log de implementação | DONE | P0 | - | `docs/development/MAKAI-IMPLEMENTATION-LOG.md` | Registrar baseline e execução | Verificar arquivo/conteúdo | Log com baseline + entrada atual | arquivo criado | append por execução | working tree |

## FASE 1 — Inventário e correção da base existente
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| CORE-001 | Contrato compartilhado de operação/evento/estado (sem renderização) | TESTING | P1 | DOC-001 | `packages/cli/src/services/operation-events.ts` | Tipos `OperationEvent/OperationState` + `makeOperationEvent()` | smoke import + cálculo percent | Contrato reutilizável por Bootstrap/Update/Agent Lab | smoke bun ok (2026-12-11) | integrar com bootstrap/updater/UI | working tree |
| BOOT-001 | Validar fluxo bootstrap real (scan/install/verify/state) | TESTING | P0 | DOC-001 | `packages/cli/src/bootstrap.ts`, `packages/cli/src/index.ts`, handlers bootstrap | Auditoria estática concluída; falta teste runtime | Teste instalação limpa + execução repetida; `makai bootstrap status/run` | Fluxo confirmado por código+execução real | auditoria 2026-12-11; commits e0889f7/9777af2/0d23f7f | executar em ambiente limpo | e0889f7 |
| BOOT-002 | Preservar fix de first-boot race | TESTING | P0 | BOOT-001 | `packages/cli/src/index.ts` | Await bootstrap quando sem state | Boot limpo sem state + boot com state | Sem race; sem bloqueio desnecessário em boots normais | commit e0889f7 | teste real | e0889f7 |
| BOOT-003 | Validar manifest/estado/progresso | TESTING | P1 | BOOT-001 | `assets/manifest.json`, `bootstrap.ts` | Conferir schema real e arquivos state/progress | `bootstrap status`, inspecionar JSON state/progress | Campos usados pela UI/CLI existem | auditoria + código | teste em execução real | - |
| RUNTIME-001 | Corrigir resolução/provisionamento CPython 3.10 MCP via uv | DONE | P0 | DOC-001 | `assets/scripts/mcp-python-setup.sh`, `assets/mcps/mcp-python/bin/mcp-python-setup.sh` (gitignored), `bootstrap.ts` | Encontrar uv, instalar python 3.10 gerenciado, criar venv isolado, instalar deps | `bash -n`; teste real `makai bootstrap python`; iniciar MCP linux; handshake MCP | MCP linux inicia sem Python do sistema | `bash -n` OK; `bootstrap python` OK; `doctor` uv/venv 3.10.22/linux-mcp-server OK; handshake MCP initialize retornou `linux-mcp-server` 1.7.0 (2026-12-11) | validar instalação limpa/Windows | 0d23f7f |
| RUNTIME-002 | Garantir fonte rastreada do setup MCP Python (não depender de asset ignorado) | TESTING | P0 | RUNTIME-001 | `packages/cli/assets/scripts/mcp-python-setup.sh`, `bootstrap.ts`, `packages/cli/script/build.ts` | Cópia rastreada existe; bootstrap prefere/copia; build.ts copia `assets/scripts` e agora copia `assets/mcp/` inteiro para stage | build linux-x64; verificar dist contém script; instalação limpa | setup corrigido presente após build/install sem edição manual | build linux-x64 2026-12-11: dist contém `assets/scripts/mcp-python-setup.sh` e `assets/mcp/python-runtime.json` (iguais ao source) | validar instalação limpa real | 0d23f7f / working tree |
| RUNTIME-003 | Integrar runtime Python no doctor | TESTING | P1 | RUNTIME-001 | `packages/cli/src/commands/handlers/doctor.ts` | Checa uv, venv python 3.10, bin linux-mcp-server, setup script | `makai doctor` em ambiente com/sem runtime | Doctor reporta estado real do runtime MCP Python | `bun run src/index.ts doctor` (2026-12-11): uv ok, mcp_python_venv ok 3.10.22, mcp_linux_server ok | testar cenário sem runtime/Windows | working tree |
| RUNTIME-004 | Testar provisionamento Python 3.10 + venv + deps + handshake MCP | BLOCKED | P0 | RUNTIME-001 | runtime local/data dir, `linux-mcp` | Executar setup real e iniciar MCP | comando real; log; handshake MCP | MCP conectado / exit 0 | - | depende execução real/ambiente/rede para uv python install | - |
| BOOT-004 | Tratar divergência asset gitignored `packages/cli/assets/mcps/**` | TODO | P1 | RUNTIME-002 | `.gitignore`, assets mcps, scripts/build | Definir política: gerar no build / manter pacote separado / rastrear fonte | build reproduzível | Sem dependência manual oculta | - | decisão de distribuição | - |

## FASE 2 — Runtime Manager
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| RUNTIME-010 | Definir contrato RuntimeManager (estado/manifest/logs) | TESTING | P1 | FASE1 | `packages/cli/src/services/mcp-python-runtime.ts`, doctor/bootstrap status/bootstrap | Modelo mínimo (id/provider/required/uv/venv/version/setup/server/ok/detail/checkedAt) persistido em `<data>/state/runtimes.json` | smoke doctor/status; verificar JSON state | Estado persistido e lido | `doctor`/`bootstrap status` mostram `mcp_python_runtime ok`; state gravado em runtimes.json | falta schema formal/sha256/plataforma | working tree |
| RUNTIME-011 | Implementar detecção/instalação Python MCP via uv (Linux) | TESTING | P0 | RUNTIME-010 | setup script/service/bootstrap | Idempotente, lock (flock), cache dirs Makai, uv-managed python | instalação limpa/repetida | Python 3.10 pronto sem Python global | `bootstrap python` idempotente ok; setup com flock+uv python install 3.10 | instalação limpa/rede real pendente | 0d23f7f |
| RUNTIME-012 | Implementar verificação/integridade do runtime+venv | TESTING | P1 | RUNTIME-011 | runtime service/status/doctor | checa binário, versão 3.10, venv, pacote linux-mcp-server | testes com venv ausente/corrompido | detecta e repara | doctor/status resolvem estado; cenário missing observado em env vazio | repair automático via comando/UI | working tree |
| RUNTIME-013 | Suporte Windows (PowerShell/cmd) para runtime Python | BLOCKED | P2 | RUNTIME-010 | scripts/windows, wrappers | fluxo equivalente sem bash | testes Windows | parity mínima | - | ambiente/decisão | - |
| RUNTIME-014 | Manifesto consumido por runtime manager | TESTING | P1 | RUNTIME-010 | `assets/mcp/python-runtime.json`, `mcp-python-runtime.ts` | resolver lê manifesto (`python.required/provider`) | teste leitura/validação | manifesto guia instalação | resolver usa manifest quando presente; fallback 3.10 | validação de schema/assinatura ausente | working tree |

## FASE 3 — Update Service
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| UPD-001 | Definir schema de manifesto de releases | TESTING | P1 | FASE1 | `docs/development/schemas/makai-release-manifest.schema.json`, `...example.json`, `packages/cli/src/services/release-manifest.ts` | versão/canal/os/arch/url/sha256/assinatura/min_version/notas | validação schema | manifesto versionado e validável | JSON parse + checks básicos ok; `validate-manifest` CLI ok no exemplo (2026-12-11) | falta validação jsonschema/assinatura em CI | working tree |
| UPD-002 | Implementar verificação de atualização (sem download) | TESTING | P1 | UPD-001 | `services/release-manifest.ts`, `update-center check` | compara manifesto local/URL(file://, https) vs versão/arch/os (sem install) | mock manifest; file://; missing-source | status real sem instalar | `update-center check` ok (local file, file:// URL, missing-source) 2026-12-11 | fetch https real não testado; falta política de origem/assinatura | working tree |
| UPD-003 | Implementar download + SHA256 + instalação atômica | TESTING | P1 | UPD-002 | `packages/cli/src/services/update-service.ts`, handlers `update-center download/apply/status` | download (file/local/https), sha256+size verify, staging, extract zip/tar.gz, atomic replace | hash inválido, interrupção, apply local | sem corromper install; apply requer --confirm | teste local isolado 2026-12-11: download+apply+sha256 ok (file:// zip) | falta assinatura/origem, retomada, self-update binário; https real validado via fallback gh auth em repo privado (2026-12-11); UI status read-only | working tree |
| UPD-004 | Implementar backup/rollback | TESTING | P1 | UPD-003 | `packages/cli/src/services/update-service.ts`, `update-center rollback` | backup antes de replace; rollback restaura | falha simulada/manual | rollback funcional | teste local 2026-12-11: v1->v2 com backup, rollback restaurou hello v1 | estado de versão pós-rollback é simplista; falta rollback automático em falha parcial | working tree |
| UPD-005 | Canais stable/beta/dev + compatibilidade | TODO | P2 | UPD-002 | manifest/updater | seleção por canal/arch/os | testes matriz | sem instalar incompatível | - | - | - |
| UPD-006 | UI/CLI Update Center consumindo serviço real | TODO | P2 | UPD-002 | onboarding/novos componentes/CLI | estados reais | testes UI/CLI | sem progresso falso | - | depende backend | - |

## FASE 4 — Agent Lab: Git local
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| LAB-001 | Definir modelo de estado Agent Lab local | TESTING | P1 | FASE1 | `packages/cli/src/services/agent-lab.ts` | repo path, branch, dirty, remotes, knowledge presence (read-only) | smoke CLI | estado real exibido | `makai agent-lab status --log --diff` ok (2026-12-11) | formalizar schema JSON/IPC | working tree |
| GIT-001 | Serviço Git local tipado (status/branch/log/diff) | TESTING | P1 | LAB-001 | `services/agent-lab.ts` + handler CLI | status/branch/head/remotes/dirty/log/diff-stat read-only | repo fixture local | leitura correta | smoke local ok com `--log --diff` | falta JSON output, fetch/pull seguros (próx. fases) | working tree |
| GIT-002 | Operações Git locais seguras (init/branch/commit) | TESTING | P2 | GIT-001 | `services/agent-lab.ts`, `agent-lab branch-create/commit/init` | confirmação para destrutivas; init/branch-create/commit tipados com --confirm (sem push/amend/remote) | testes repo temp | sem sobrescrever alterações | init/branch-create/commit testados em repos temp (confirm/guards/nome inválido/conflito/nada staged) 2026-12-11 | checkout dedicado não exposto; sem integração remota | working tree |
| GIT-003 | Proteção contra dirty/conflicts | TESTING | P1 | GIT-001 | `services/agent-lab.ts`, handler status/branch-create | detecta dirty/conflicts/upstream/ahead-behind + `guards`; branch-create bloqueia conflitos/sem confirm | testes dirty/conflict | erros claros antes de operações destrutivas | status JSON guards ok; branch-create bloqueado em repo com conflito (2026-12-11) | aplicar guards em commit/push/fetch/pull quando existirem | working tree |

## FASE 5 — Agent Lab: GitHub
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| GIT-010 | Design auth segura GitHub (SSH/gh/HTTPS) | TESTING | P2 | GIT-001 | `knowledge/research/github-ops.md`, gh/git config | gh auth via stdin (sem eco), gh auth setup-git; SSH documentado | revisão segurança + uso real | sem segredos persistidos em repo/log | gh instalado+autenticado; repo prompts criado (2026-12-11) | falta UX/UI para seleção de método; token já foi fornecido no chat pelo usuário (não persistido por mim) | working tree |
| GIT-011 | Listar/selecionar remotes e repos | TESTING | P2 | GIT-010 | `services/agent-lab.ts`, CLI remote-add/remote-set-url | add/set remote com --confirm e validação URL | teste repo local | remote explícito | smoke local ok (add duplicado bloqueado) 2026-12-11 | sem listagem de repos GitHub via API/UI | working tree |
| GIT-012 | Fetch/pull/push com confirmação | TESTING | P2 | GIT-011 | `services/agent-lab.ts`, CLI fetch/pull/push | confirmação obrigatória; pull bloqueia dirty; push sem force | repo teste local (bare+clone) | sem push automático | smoke local: fetch/pull/push ok com confirm; sem confirm bloqueado (2026-12-11) | falta teste contra GitHub real no fork; sem UI | working tree |

## FASE 6 — Interfaces
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| UI-001 | Consolidar onboarding como Bootstrap Center inicial (real) | TESTING | P1 | BOOT-001 | `packages/app/src/shell/makai-onboarding.tsx` | 3 abas reais locais (bootstrap/update/agent-lab) sem ação falsa; Agent Lab/Update consomem status real via IPC quando disponível | teste visual/manual no app | estados exibidos correspondem ao backend/local | commit 9777af2 + wiring IPC/status 2026-12-11 | separar em telas/rotas depois | working tree |
| CORE-002 | Expor AgentLab/Doctor/UpdateCenter status via IPC tipado (read-only) | TESTING | P1 | CORE-001,GIT-001 | `packages/desktop/src/shared/ipc-rpc/app.ts`, `packages/desktop/src/main/ipc-handlers/app.ts`, `renderer/api*.ts`, `renderer/platform/index.ts`, `app runtime/platform` | RPCs `AppAgentLabStatus`/`AppDoctorStatus`/`AppUpdateCenterStatus` chamam CLI JSON | typecheck desktop; smoke manual | renderer pode consultar estado real sem shell arbitrário | typecheck desktop anterior ok (erro pré-existente não relacionado) 2026-12-11; wiring renderer/app adicionado | ligar ações confirmadas (fetch/pull/push/apply) via IPC tipado | working tree |
| UI-002 | Separar Bootstrap Center e Agent Lab em superfícies próprias | TODO | P2 | RUNTIME-010,UPD-002,LAB-001 | app shell/routes/components | navegação e serviços compartilhados | teste UI | sem duplicar lógica | - | depende backends | - |
| UI-003 | Ligar Update Center a backend real | BLOCKED | P2 | UPD-002 | UI + IPC/CLI | mostrar check/download/verify/install/rollback reais | testes e2e | sem progresso fictício | - | backend update | - |
| UI-004 | Ligar Agent Lab a backend real | BLOCKED | P2 | GIT-001 | UI + IPC/CLI | status git/repos real | testes e2e | sem ações falsas | - | backend agent lab | - |

## FASE 7 — Integração, testes e distribuição
| ID | Descrição | Estado | Prioridade | Dependências | Arquivos | Implementação | Testes obrigatórios | Critérios de aceitação | Evidências | Pendências | Commit |
|---|---|---|---:|---|---|---|---|---|---|---|---|
| TEST-001 | Smoke CLI bootstrap/python/doctor | TESTING | P1 | RUNTIME-001 | CLI handlers | executar comandos reais | saída capturada | comandos retornam estado real | `doctor` e `bootstrap python` executados (2026-12-11): uv ok, venv 3.10.22 ok, setup ok, `mcp-python-runtime pronto` | smoke `bootstrap status`; cenário sem runtime | - |
| TEST-002 | E2E MCP linux python runtime | DONE | P0 | RUNTIME-001 | setup/runtime/mcp | instalar 3.10 + venv + iniciar linux-mcp-server | handshake MCP | sem exit 127 | handshake stdio 2026-12-11: `initialize` => `result.serverInfo.name=linux-mcp-server`, `version=1.7.0`, tools capabilities ok | repetir em instalação limpa | 0d23f7f / local |
| TEST-003 | Build linux-x64 inclui setup rastreado | DONE | P0 | RUNTIME-002 | build.ts/assets/scripts | build e inspeção dist | `bun run ... build.ts --skip-install` + rg | script presente no dist/assets | build `cli-linux-x64` OK (2026-12-11); `dist/.../assets/scripts/mcp-python-setup.sh` e `.../assets/mcp/python-runtime.json` presentes e iguais ao source | - | working tree |
| TEST-004 | Instalação limpa/upgrade local | BLOCKED | P1 | BOOT-001,RUNTIME-011 | bootstrap/state | teste manual controlado | evidência logs/state | first boot provisiona | - | ambiente limpo | - |
| DOC-010 | Documentar limitações reais e operação | TODO | P2 | FASE1 | docs | atualizar docs operacionais | revisão | sem claims falsos | - | - | - |

## Ordem recomendada (próximas execuções)
1. RUNTIME-002/TEST-003 (garantir setup rastreado no build/dist).
2. RUNTIME-003 (doctor runtime python).
3. TEST-001/TEST-002 (validação real MCP Python).
4. RUNTIME-010/011 (RuntimeManager mínimo).
5. UPD-001/002 (manifesto/check real).
6. GIT-001 (git local read-only).
