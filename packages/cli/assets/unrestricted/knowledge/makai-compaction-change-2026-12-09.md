# Mudança: novo sistema de compactação Makai (registro incremental)

Data: 2026-12-09
Branch/worktree: `/mnt/2a44842e-9b01-4278-9533-0cc8f2c5fd2a/Makai_coder` (HEAD 961f2cf, worktree já tinha alterações pré-existentes; não revertidas)

## Entrega desta rodada (pré-implementação + fundação)
- Auditoria completa registrada: `runtime/config/makai_coder/knowledge/makai-compaction-architecture.md` (9 itens obrigatórios: comparação 4 projetos, módulos examinados, reaproveitar/reimplementar/descartar, arquitetura final, plano integração, plano testes, riscos/limitações).
- Knowledge atualizado: `INDEX.md` e `selector.md` incluem `makai-compaction-architecture.md`.

## O que já existe no core (base)
- Motor único: `packages/core/src/session/compaction.ts` (summary/native/precompute/budget/keep-tail).
- Boundary/tail: `packages/core/src/session/history.ts`.
- Checkpoint LLM: `packages/core/src/session/runner/to-llm-message.ts` injeta `<conversation-checkpoint>` + `<memory-anchor>`.
- Âncora determinística: `packages/core/src/session/memory/manifest.ts`.
- Subagents/background snapshot: `compaction-subagents.ts`, `compaction-background.ts`.

## Mudança de código planejada (próxima etapa, sem motor concorrente)
1. Summary v2 (11 seções) compatível com v1.
2. Manifesto/index de artefatos (files touched + refs MCP/tool outputs) em metadata.
3. Compiler determinístico (dedupe seguro/purge erro/trim protegido/offload por ref) antes do resumo.
4. Audit de integridade (atomicidade tool_call/tool_result, cobertura mínima).
5. Recovery API interna (expand/describe por ref).

## Status de testes
- Nesta rodada: auditoria + docs; nenhum teste executado ainda. Execução de testes obrigatória na etapa de implementação.

## Riscos conhecidos
- Licença Context Mode ambígua (FSL-1.1-MIT vs MIT no package.json): não copiar código.
- Não criar DB/motor paralelo; preservar original como fonte da verdade.
