# Makai Compaction — auditoria e arquitetura alvo (pré-implementação)

Data: 2026-12-09
Status: **PRÉ-IMPLEMENTAÇÃO (entrega obrigatória antes de alterar comportamento)**.
Escopo avaliado no fork: /mnt/2a44842e-9b01-4278-9533-0cc8f2c5fd2a/Makai_coder (HEAD 961f2cf, árvore local com modificações pré-existentes não tocadas nesta auditoria).

## 0. Regra de execução desta etapa
- Nenhum comportamento de runtime foi alterado.
- Nenhum teste foi executado nesta etapa (somente auditoria/leitura). Testes de implementação/continuidade/integridade/recuperação são obrigatórios antes de declarar concluído (ver secao 8).

## 1. Comparacao dos 4 projetos avaliados (e referencias existentes)

| Projeto | Licenca / deps | O que faz de fato (evidencia) | O que aproveitar | O que NAO importar como motor |
|---|---|---|---|---|
| **ACM** (BonzTM/agent-context-manager, MIT, Go 1.26.6, SQLite/FTS; CLI binario) | MIT (LICENSE); go.mod stdlib+SQLite; sem runtime JS. | Armazena historico lossless em SQLite por projeto; ingestao dedupe por hash/seq (internal/core/service.go, store/sqlite_core.go); DAG de resumos leaf+condensed com ponteiros para mensagens originais (store/sqlite_dag.go CreateLeafSummary/CreateCondensedSummary + summary_messages/summary_parents); compactacao por budget/fresh-tail (engine/engine.go); expansao/recuperacao deterministica (engine/assemble.go Expand/ExpandToMessages/ExpandQuery, renderSummary com <summary id ... acm expand>); recall por rank/termos com budget (agents/recall.go); integracao OpenCode como plugin fino que chama o binario e aplica plano de contexto (install/assets/opencode-acm.ts: buffer user/assistant/tool, ingest idempotente, context/compaction hook, applyPlan/summary/recall). | **Modelo conceitual principal**: fonte da verdade = historico original; resumo = projecao; DAG/manifesto com IDs recuperaveis; fresh-tail protegido; drill-down/expand deterministico; ingest idempotente; boundary de recall por budget. | Nao usar ACM como segundo motor de compactacao dentro do runner do OpenCode; nao introduzir binario Go obrigatorio no caminho critico; nao duplicar store de sessao (Makai ja tem DB/sessao). Reimplementar os invariantes em TS/Effect no store existente. |
| **ContextChef** (MyPrototypeWhat/context-chef, MIT, monorepo TS/pnpm, @context-chef/core) | MIT; Node>=20; tiktoken/tokenizer. Codigo inspecionado: packages/core/src/chef.ts (~74k), types/index.ts (~16k), overflow/index.ts, adapters/*, index.ts. | Compilador/orquestrador de contexto (ContextChef): pipeline de modulos (janitor/pruner/offloader/compressor/selector/memory/dedupe), budget/tokenizer, guardrail de overflow (GuardrailMode: off/warn/block/compact), estado/historico, eventos/hooks, snapshot/restore, persistencia via adapter, skill packaging. Integracao OpenCode nao nativa no core (adapters AI SDK). | **Ideias de compilador**: orcamento explicito por estagio; dedupe; prune de tool output; offload de payload grande para referencia recuperavel; overflow guard deterministico; snapshot/restore; pipeline observavel por eventos. | Nao substituir runner/storage do Makai; nao adicionar segundo pipeline de mensagens concorrente; nao depender de modo "compact" externo que reescreva historico fora do projector/store; evitar complexidade de modulos sem lacuna real. |
| **Context Mode** (mksglu/context-mode, README FSL-1.1-MIT; package.json "MIT" — **conflito a resolver antes de copiar codigo**), Node>=18, MCP server + hooks/plugins | Licenca ambigua (README FSL-1.1-MIT vs package.json MIT). Arquitetura: MCP server (stdio) indexa tool outputs em SQLite FTS5 + knowledge store, ferramentas ctx_* (search/fetch/stats/doctor), hooks PreToolUse/PostToolUse/PreCompact/SessionStart; plugin OpenCode em src/adapters/opencode.ts. | Otimiza custo de **resultados de ferramenta/MCP**: intercepta/roteia outputs grandes para sandbox/store, expoe busca/fetch seletivo em vez de injetar blob bruto; resume/upgrade de sessao. Nao e compactador de historico de chat do Makai; e camada de virtualizacao de dados de ferramenta. | **Principio**: resultado grande vira artefato enderecavel + resumo/referencia curta no contexto; recuperacao seletiva (search/fetch); nunca destruir original; pos-compactacao recuperar por referencia. | Nao usar como motor de compaction de sessao; nao adicionar servidor MCP paralelo para "gerenciar" o mesmo historico; nao depender de plugin externo para corretude basica; nao copiar codigo antes de esclarecer licenca. |
| **OpenCode Live Compaction** (nahuelcio/opencode-live-compaction, MIT, plugin TS/Bun) | MIT; depende de hooks OpenCode (experimental.session.compacting, experimental.chat.messages.transform, tool.execute.after). Codigo auditavel: src/index.ts, prompt.ts, strategies.ts, files-touched.ts, compress.ts, config.ts, glob.ts. | Substitui prompt de compactacao por template de 11 secoes (Brief, User Intent Trail, Constraints, Errors/Dead Ends, Decisions, Status, Task Continuity, Open Issues, Next Steps, Mandatory Reading, Files Touched); injeta manifesto de arquivos tocados; aplica trim/dedupe/purge-errors/turn-protection/protected-file patterns antes da compactacao; tool compress manual por range; auto-continue. **Nao persiste historico original proprio**; opera sobre mensagens do host. | **Formato de resumo/checkpoint** (11 secoes) alinhado a diretriz; rastreador de arquivos tocados; guardrails de reducao de ruido (dedupe, purge erro antigo, trim por ferramenta, protecao de turnos recentes/arquivos protegidos); noção de "focus directive". | Nao usar como segundo motor; nao confiar em trim como fonte de verdade; nao aplicar dedupe que quebre pares tool_call/tool_result; nao mover politica para plugin opcional quando o core precisa garantir invariantes. |
| **Memory Anchor (ja no Makai)** | interno | packages/core/src/session/memory/manifest.ts: manifesto deterministico v1 (goal,rules,constraints,decisions,progress,todos,files,tools,skills,errors,next,pointers,evidence), extracao heuristica, merge dedup/cap, render <memory-anchor>. compaction.ts extrai/merge e grava metadata.memory_anchor; runner/to-llm-message.ts injeta no checkpoint. | Reaproveitar como ancora deterministica complementar (baixo custo, sem modelo). | Nao e historico completo nem recuperacao literal; nao pode substituir manifesto/indice persistente. |
| **ReMe / Context Engine** (referencias da diretriz) | nao auditados em codigo nesta etapa (sem alvo local no fork) | Citados como referencia complementar. | So considerar se lacuna real permanecer apos os 4 + MemoryAnchor. | Nao adicionar motor/DB paralelo por "completude". |

## 2. Modulos/arquivos do fork examinados (pontos reais)

### Compactacao / historico / prompt
- packages/core/src/session/compaction.ts (65819 B): SessionCompaction.Service — config (auto/background/buffer/keep), budget/ceiling, selecao de modelo, split prefix+tail, resumo por LLM com prompt estruturado (Objective/Requirements/Decisions/Work State/Next Move/Relevant Files/Important Context), precompute background, native compaction (provider), shrink/flatten em overflow, publish Started/Delta/Ended/Failed, grava uso, snapshot subagents/background, injeta memory_anchor no metadata.
- packages/core/src/session/compaction-background.ts (2479 B): coleta jobs de background rodando.
- packages/core/src/session/compaction-subagents.ts (4628 B): coleta subagents running/idle diretos.
- packages/core/src/session/history.ts (27630 B): boundary de compaction completa, hidratacao de blobs/parts, keepID/recent tail, filtro de instrucoes superseded/epochs, janela nativa replayavel, entriesForRunner.
- packages/core/src/session/runner/to-llm-message.ts (24897 B): converte historico para LLM; compaction summary vira <conversation-checkpoint> com summary + recent + subagents + background-work + <memory-anchor>; native compaction replays native.messages; preserva tool call/result/provider metadata.
- packages/core/src/session/memory/manifest.ts (7057 B): Manifest v1 heuristico deterministico.
- packages/core/src/session/recent-text.ts (3512 B): reconstrui texto verbatim do tail kept.
- packages/core/src/session/context.ts (7865 B): monta contexto (session/agent/instructions/tools/model/history).
- packages/core/src/session/prompt.ts (46929 B), system-prompt.ts (3842 B), instructions.ts (5663 B), instruction-entry.ts (6718 B), instruction-state.ts (2449 B).
- packages/core/src/session/model-request.ts (21779 B): montagem de request LLM + limite de saida por janela/headroom.
- packages/core/src/session/runner/{llm.ts,step.ts,retry.ts,model.ts,index.ts}: execucao/step/retry/model selection.
- packages/core/src/session/{store.ts,projector.ts,message.ts,schema.ts,sql.ts,event.ts,usage.ts,background.ts,subagent-*.ts,execution.ts,run-coordinator.ts,inbox.ts}: persistencia/projecao/eventos/execucao.

### Config / plugin / MCP / tool
- packages/schema/src/config/compaction.ts: schema auto/background/buffer/keep.tokens.
- packages/core/src/config/plugin/compaction.ts: aplica config em SessionCompaction.
- packages/core/src/config.ts (25797 B): carregamento/reload de config.
- packages/core/src/plugin/hooks.ts (4414 B): hooks de plugin (session/tool/permission/shell/aisdk).
- packages/core/src/mcp/index.ts (61649 B): runtime MCP (status/conexoes/tools/resources/prompts, pool, auth, eventos).
- packages/core/src/tool/mcp.ts (8053 B): exposicao de tools MCP ao registry.

### Testes existentes relevantes
- packages/core/test/session-compaction.test.ts (79876 B) — principal.
- packages/core/test/session-compact.test.ts (15360 B).
- packages/core/test/config/compaction.test.ts (7047 B).
- Outros relacionados: session-native-compaction.test.ts, ai/test/provider/compaction*.test.ts, componentes session-ui de compaction.

## 3. O que pode ser aproveitado (por origem)

### Do Makai atual (base obrigatoria)
- Persistencia de sessao/mensagens/partes/blobs/projecao (SessionStore/SessionProjector/DB) como **fonte da verdade**.
- Boundary de compaction + keep-tail + native replay ja existentes.
- memory_anchor deterministico (manifest v1) como ancora rapida.
- Eventos de compaction e integracao de config/plugin.
- Subagents/background snapshots no checkpoint.

### Do ACM (reimplementar invariantes)
- Registro lossless indexavel por IDs/seq (sem destruir original).
- DAG/manifesto de spans resumidos com ponteiros para mensagens/tool parts originais.
- Fresh-tail protegido + compactacao por budget.
- Drill-down deterministico (expand/describe/search) sobre original/summary.
- Ingest idempotente e politica de recall com budget.

### Do ContextChef (adaptar como politica)
- Budget compiler por estagio (janitor/dedupe/prune/offload/select) **antes** do resumo LLM.
- Overflow guard explicito (warn/block/compact) mapeado para politica Makai.
- Offload de payload grande para referencia recuperavel (blob/ref) em vez de inline.
- Snapshot/restore de visao compilada (nao do historico original).

### Do Context Mode (adaptar para MCP/tool outputs)
- Tool-result virtualization: outputs grandes -> artefato/blob + indice + stub recuperavel.
- Recuperacao seletiva sob demanda (search/fetch por ID/trecho), inclusive pos-compactacao.
- Captura de metadados MCP (server/tool/call/input/output hash/size) sem quebrar protocolo.

### Do Live Compaction (adotar formato/guardrails)
- Template de resumo 11 secoes (adaptado): Brief, User Intent Trail, Constraints, Errors and Dead Ends, Decisions, Status, Task Continuity, Open Issues, Next Steps, Mandatory Reading, Files Touched.
- Files-touched manifest (R/W/E/D) derivado de tool parts reais.
- Dedupe/purge-errors/trim com protecao de turnos recentes e arquivos protegidos.
- Focus directive (opcional) como restricao de preservacao.

## 4. O que deve ser reimplementado

1. **Compaction Manifest Store (novo, no DB do Makai)**: tabela(s) de manifesto/index para spans compactados, artefatos offload e refs MCP; IDs estaveis apontando para mensagens/parts originais (sem DB paralelo).
2. **Capture/index pass**: indexar mensagens/tool-calls/resultados/erros/arquivos tocados por seq; hash e tamanho; idempotente.
3. **Tool/MCP output offload**: para outputs acima de limiar, persistir conteudo original (blob ja existe) + indice lexical/metadata e deixar stub curto com ref recuperavel.
4. **Budget compiler (pre-LLM)**: pipeline deterministico (dedupe seguro, purge de erro antigo, trim de outputs grandes com protecao, selecao por orcamento) que produz entrada de resumo sem tocar no original.
5. **Summary builder v2**: prompt/estrutura 11 secoes + trilha de intencao + continuidade exata + mandatory reading + files touched + refs de evidencia (IDs de msg/tool/artifact).
6. **Audit/verify pass**: checar que resumo contem refs obrigatorias (objetivo, decisoes, arquivos, erros, proximo passo) e que tool-call/tool-result atomicos nao foram quebrados.
7. **Recovery API interna**: expand/describe/search por summary/span/artifact ID (para runner/tooling interno), retornando original literal.
8. **MCP atomicity guard**: nunca separar call/result; nunca remover mensagens necessarias a validade de protocolo/replay nativo.
9. **Metricas**: tokens antes/depois, latencia, bytes offload, hits de recuperacao, falhas de auditoria.

## 5. O que e redundante / deve ser descartado

- Segundo motor de compaction concorrendo com SessionCompaction.
- Segundo banco/arquivo de verdade paralelo ao store do Makai para o mesmo historico.
- Resumos conflitantes (manter um checkpoint ativo por boundary; precompute so como cache do mesmo schema/politica).
- Plugin externo obrigatorio para corretude (Live Compaction/Context Mode podem inspirar; core garante invariantes).
- Destruicao de tool output original (trim/offload so na visao compilada; original preservado).
- Reescrita de historico para "limpar" mensagens de protocolo/tool.
- Dependencia de binario Go/servico MCP externo no caminho critico.

## 6. Arquitetura final proposta (sem motores concorrentes)

### Invariantes
- **Fonte da verdade**: mensagens/parts/blobs originais no store Makai.
- **Resumo** = projecao compacta derivada; **nunca** substitui original.
- **Manifesto/indice** = auxiliar recuperavel (JSON em metadata + tabelas/index no DB Makai).
- **Atomicidade**: pares tool_call/tool_result/MCP e blocos de protocolo permanecem validos.
- **Uma politica**: um unico servico de compaction no core decide CAPTURE->PERSIST->INDEX->COMPILE->COMPACT->AUDIT->RECOVER.

### Fluxo
1. **CAPTURE**: projector/compaction le mensagens desde ultimo boundary; extrai fatos (intent trail, decisoes, erros, arquivos, tool calls MCP, artifacts).
2. **PERSIST**: garante blobs/partes originais persistidos; registra spans/artefatos com IDs estaveis.
3. **INDEX**: atualiza manifesto/index (seq range, hashes, tokens, paths, tool names, MCP server/tool, error flags).
4. **COMPILE**: orcamento deterministico (dedupe seguro, purge erro antigo, offload output grande -> ref, keep tail protegido, selecao por prioridade).
5. **COMPACT**: gera resumo v2 (11 secoes) com refs de evidencia; grava compaction message metadata {summary schema v2, keepID, recent, manifest_ref, memory_anchor, files_touched, audit}.
6. **AUDIT**: valida cobertura minima (objetivo/estado/next/errors/files/decisions/refs) e atomicidade; se falhar, marca falha e nao promove checkpoint invalido.
7. **RECOVER**: recuperacao sob demanda por ref/ID (expand/search/fetch) para mensagens/parts/blobs originais; pos-compactacao o modelo recebe refs curtas.

### Componentes (incrementais)
- session/compaction.ts — orquestrador unico (mantem nome/servico).
- session/compaction-manifest.ts (novo) — schema + persist/index/lookup.
- session/compaction-compiler.ts (novo) — budget/dedupe/purge/offload/selection.
- session/compaction-summary.ts (novo) — prompt v2 + parse/normalize 11 secoes.
- session/compaction-audit.ts (novo) — invariantes/atomicidade/cobertura.
- session/memory/manifest.ts — mantido como ancora deterministica; mergeado ao manifest v2.
- session/history.ts / runner/to-llm-message.ts — ler metadata v2 compativel com v1.
- mcp/index.ts + tool/mcp.ts — ponto de captura de tamanho/hash/server/tool (sem mudar semantica de execucao).

## 7. Plano de integracao (por etapas)

1. **Etapa A (schema/compat)**: estender metadata de compaction (v2) mantendo leitura v1; adicionar schema de manifest/refs; sem mudar prompt.
2. **Etapa B (manifest/index)**: persistir manifesto/index e files-touched no DB/store; feature flag interna.
3. **Etapa C (compiler)**: offload/dedupe/purge/trim protegidos na visao compilada; preservar originais.
4. **Etapa D (summary v2)**: prompt 11 secoes + refs; manter fallback v1.
5. **Etapa E (audit/recovery)**: validacao pos-geracao + API interna de expand/describe/search por ref.
6. **Etapa F (MCP optimization)**: stubs recuperaveis para outputs MCP grandes; teste de replay/protocolo.
7. **Etapa G (telemetria/testes comparativos)**: medir A-D e cenarios longos.

Pontos de encaixe reais: compaction.ts (orquestracao), history.ts (boundary/tail), to-llm-message.ts (render checkpoint), projector.ts/store.ts/sql.ts (persistencia), mcp/index.ts+tool/mcp.ts (captura/output), config/plugin/compaction.ts+schema (flags), session-ui (render opcional de secoes novas).

## 8. Plano de testes (obrigatorio antes de concluir implementacao)

### Unidade/integracao (core)
- Manifest/index: ids estaveis, idempotencia, dedupe, expansao literal.
- Compiler: nao quebra pares tool_call/tool_result; protege turnos recentes/arquivos protegidos; offload preserva original.
- Summary v2: parse/normalizacao 11 secoes; compat v1.
- Audit: falha quando falta next/estado/erros criticos/refs; nao promove checkpoint invalido.
- MCP: output grande vira stub+ref; recuperacao retorna original; replay nativo intacto.

### Comparativo (A-D)
- A: compaction original Makai (baseline).
- B: ACM isolado (referencia conceitual; se nao integrado, comparar por protocolo simulado/benchmark de politica).
- C: ContextChef isolado (politica de budget/offload simulada).
- D: arquitetura integrada Makai.
Metricas: tokens antes/depois, latencia, preservacao de informacoes criticas, recuperacao literal, recuperacao tool-calls, recuperacao de erros, precisao de estado, consistencia apos compactacoes sucessivas, falsos positivos de recuperacao, perda de informacao.

### Cenario longo (>=20 compactacoes)
Script de simulacao com: chamadas MCP, resultados extensos, modificacoes de arquivos, erros, decisoes contraditorias, subtarefas paralelas. Validar continuidade apos cada compactacao N/20; verificar refs recuperaveis e ausencia de quebra de protocolo.

### Comandos (a rodar na implementacao)
- bun test packages/core/test/session-compaction.test.ts packages/core/test/session-compact.test.ts packages/core/test/config/compaction.test.ts (alvo minimo; ajustar conforme arquivos novos).
- testes novos: packages/core/test/session-compaction-*.test.ts (manifest/compiler/audit/recovery/mcp-offload).
- typecheck/build do pacote afetado conforme AGENTS do fork.

## 9. Riscos e limitacoes

- **Context Mode licenca ambigua** (README FSL-1.1-MIT vs package.json MIT): nao copiar codigo ate esclarecido; usar apenas ideias.
- **ContextChef/Context Mode nao sao plugaveis diretamente** no runner Effect do Makai; adaptacao parcial pode introduzir bugs de orcamento.
- **Offload agressivo** pode esconder detalhe necessario; mitigacao: refs + recuperacao facil + protecao de turnos recentes.
- **Dedupe/purge** pode quebrar causalidade de ferramenta se aplicado ao historico original; aplicar so na visao compilada.
- **Native compaction de provider** pode nao aceitar schema custom; manter caminho summary local e metadados compativeis.
- **Custo de tokens**: precompute e auditoria adicionam chamadas; limitar por politica/background e cache por hash de prefixo.
- **Complexidade DB**: novas tabelas exigem migracao cuidadosa e testes de projector/store.
- **Estado atual do worktree**: ha muitas modificacoes pre-existentes; implementacao deve ser diff minimo e nao tocar arquivos alheios.

## 10. Proximo passo real (implementacao)
1. Criar schema de metadata/manifest v2 (compat v1) + tabelas/index no store.
2. Implementar compiler+offload+files-touched deterministicos.
3. Trocar prompt para v2 (11 secoes) mantendo fallback.
4. Adicionar audit/recovery.
5. Rodar testes alvo e cenario >=20 compactacoes; registrar resultados em doc de mudanca.

## Evidencias coletadas (locais)
- Codigo-fonte externo baixado para auditoria: /tmp/makai/acm-*.txt, /tmp/makai/chef-*.txt, /tmp/makai/cm-*.txt, /tmp/makai/live-*.ts.
- Fork inspecionado: arquivos listados na secao 2 (leitura direta).
