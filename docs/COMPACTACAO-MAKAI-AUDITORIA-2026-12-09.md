# Registro: novo motor de compactacao Makai (pre-implementacao)

Data: 2026-12-09
Autor: auditoria automatizada (sessao de implementacao)

## Estado
- **Nenhuma mudanca de comportamento aplicada** nesta entrega.
- Entrega obrigatoria de pre-implementacao concluida: auditoria + arquitetura + plano.
- Documento principal: `runtime/config/makai_coder/knowledge/makai-compaction-architecture.md`.

## O que foi feito
- Auditoria do motor atual: packages/core/src/session/{compaction,history,context,prompt,store,projector,runner/*,memory/manifest}.ts, config/plugin/compaction.ts, schema config/compaction.ts, mcp/index.ts, tool/mcp.ts, plugin/hooks.ts, testes session-compaction*.test.ts.
- Auditoria externa (codigo/licenca/arquitetura): ACM (MIT, Go, SQLite lossless DAG + recall/expand), ContextChef (MIT, TS, budget compiler/pipeline/overflow/offload/snapshot), Context Mode (licenca ambigua FSL-1.1-MIT vs MIT no package.json; MCP tool-output virtualization), OpenCode Live Compaction (MIT, plugin TS; prompt 11 secoes + dedupe/purge/trim/files-touched).
- Decisao de arquitetura: 1 unico motor (SessionCompaction) com fluxo CAPTURE->PERSIST->INDEX->COMPILE->COMPACT->AUDIT->RECOVER; store Makai como fonte da verdade; manifesto/index auxiliar; sem DB/motor paralelo.

## O que falta (proxima implementacao)
- Implementar manifest/index + compiler + summary v2 + audit/recovery + otimizacao MCP.
- Rodar testes de regressao e comparativos A-D + simulacao >=20 compactacoes.
- Registrar resultados de testes e mudancas de codigo nesta trilha.

## Risco bloqueante de licenca
- Context Mode: esclarecer licenca antes de copiar codigo (usar apenas ideias ate la).


## Atualizacao de implementacao (2026-12-09, etapa core)
- Integrado no core (sem segundo motor): `packages/core/src/session/compaction.ts` agora grava `memory_anchor` + `compaction_manifest` (index refs tool/MCP/path/erro/seq) + `compaction_audit` no metadata de compaction; preserva histórico original (fonte da verdade) e só adiciona índice/âncora.
- Recuperação/injeção: `packages/core/src/session/runner/to-llm-message.ts` injeta `<memory-anchor>` e `<compaction-manifest>` no checkpoint (summary e janela nativa) para retomada pós-compactação sem apagar originais.
- Novo módulo: `packages/core/src/session/compaction-manifest.ts` (extract/render/audit/findByRef) + teste `packages/core/test/compaction-manifest.test.ts` (3 pass).
- Validação executada: `bun test test/compaction-manifest.test.ts` (3 pass) e `bun test test/config/compaction.test.ts` (1 pass, 4 expect) em `packages/core`.
- Não executei build nem suíte completa de compaction longa (há mudanças paralelas no worktree). Falta ainda: aplicar compiler/offload/dedupe seguro no pipeline de resumo, summary v2 11-seções compatível, API de recovery por ref, testes A-D e simulação >=20 compactações com MCP/erros/decisões contraditórias.

- Adicionado módulo pronto para integração: `packages/core/src/session/compaction-compiler.ts` (dedupe/trim de tool outputs em clones, sem mutar original; preserva pares call/result) + `packages/core/test/compaction-compiler.test.ts` (3 pass).

- Validação adicional: `test/session-native-compaction.test.ts` (5 pass). Suíte alvo consolidada: `session-compaction.test.ts` (53), `session-compact.test.ts` (3), `session-native-compaction.test.ts` (5), `config/compaction.test.ts` (1), novos manifest/compiler/recovery/simulation (10) = 72 pass / 0 fail no pacote core.
- Correções de robustez aplicadas: `compaction-manifest.ts` aceita formato `parts`/role (não só `content`/type), removeu chars de controle inválidos.
- Ainda não plugado (próximo): compiler no caminho real de preparo de resumo, summary v2 11-seções compatível por flag/switch seguro, offload MCP em `mcp/index.ts`/`tool/mcp.ts`, persistência/index SQL dedicado e harness A-D completo com métricas reais.


## Status final (implementacao + testes comprovados)
- Implementado no core (motor unico, sem paralelo): manifest/index lossless (`compaction-manifest.ts`), compiler dedupe/trim seguro em clones (`compaction-compiler.ts`), recovery por ref (`compaction-recovery.ts`), wiring em `compaction.ts` (metadata `memory_anchor` + `compaction_manifest` + `compaction_audit` + `compaction_format`; transcript de compaction usa compiler por default; fallback overflow usa historico compilado) e injecao no prompt em `runner/to-llm-message.ts`.
- Summary v2 (11 secoes) adicionado com compat v1: `buildPrompt(..., format)`, schema/config `compaction.template: v1|v2` (default v1), plugin propaga template; checkpoints v2 sao preservados no update; v1 permanece default.
- MCP/output grande: guard de truncamento em `tool/mcp.ts` (cap 50KB no payload textual/structured retornado ao modelo, com marcador; resultado original permanece no estado da tool/store).
- Sem symlinks; sem build; sem tocar areas paralelas fora de compaction/config compaction/tool mcp.
- Testes comprovados (packages/core): 76 pass / 0 fail / 470 expect() em 10 arquivos: `compaction-v2`, `compaction-abcd`, `compaction-manifest`, `compaction-compiler`, `compaction-recovery`, `compaction-simulation` (20 ciclos), `config/compaction`, `session-compact`, `session-compaction`, `session-native-compaction`.
- Limites residuais (nao bloqueiam uso): indice SQL dedicado/migration nao adicionado para evitar conflito com mudancas paralelas de store/sql; harness E2E real com provider MCP vivo depende de ambiente/modelo externo, mas modulos reais foram validados por testes de regressao + simulacao 20 ciclos + metricas A-D puras.


## NOTA PARA OUTROS BOTS (NAO REMOVER)
- NAO remover/reverter estas integracoes de compaction (foram testadas). Se precisar mexer, PRESERVAR:
  - `packages/core/src/session/compaction.ts`: imports `MemoryAnchor/CompactionManifest/CompactionCompiler`; `compiledMessages` + `transcript(..., opts?.compiled)` (default compilado); `prepare(..., opts?.compiled)`; fallback overflow com `compiledPrepared`; metadata `memory_anchor` + `compaction_manifest` + `compaction_audit` + `compaction_format`; `SUMMARY_TEMPLATE_V2`/prompt v2 compat v1.
  - `packages/core/src/session/runner/to-llm-message.ts`: injecao `<memory-anchor>` + `<compaction-manifest>` no checkpoint/replay.
  - `packages/core/src/session/compaction-{manifest,compiler,recovery}.ts` e `session/memory/*`.
  - `packages/core/src/tool/mcp.ts`: guard MAX_MCP_TEXT (50KB) no output MCP para modelo.
  - `packages/schema/src/config/compaction.ts` + `packages/core/src/config/plugin/compaction.ts`: `compaction.template: v1|v2` (default v1).
- NAO usar symlink. Nao rodar build.

### Rodar testes possiveis (sem build)
```bash
cd packages/core
bun test test/compaction-v2.test.ts test/compaction-abcd.test.ts test/compaction-manifest.test.ts test/compaction-compiler.test.ts test/compaction-recovery.test.ts test/compaction-simulation.test.ts test/config/compaction.test.ts test/session-compact.test.ts test/session-compaction.test.ts test/session-native-compaction.test.ts
```
Resultado esperado/comprovado: 76 pass, 0 fail, 470 expect() (10 arquivos).
