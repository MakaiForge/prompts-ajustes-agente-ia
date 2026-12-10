# MCP Intelligence Engine (Makai)

## Estado (2026-12-09) — implementado no fork (aditivo, sem quebrar MCP existente)

### Núcleo
- `packages/core/src/mcp/intelligence.ts` (`McpIntelligence`): registry/index lexical BM25-like (funciona sem embeddings) + fallback semântico determinístico; `analyzeContext` (intent/lang/ações/caps/fase, detecta mudança por contexto); `searchTools`; `decide` (KEEP_ACTIVE/ACTIVATE/DEFER/DEACTIVATE/PINNED/REQUIRES_APPROVAL, razão+confiança, budget por tokens, respeita pinned/in-flight/excluded/requiresApproval); `applyDecisions`/sessão isolada; métricas (precision/recall, tokens antes/depois, execução); `catalogOnly/compactSchema`; registry/hash/invalidade embeddings (`setServerHash`/tools.list_changed equivalente por hash).
- `packages/core/src/mcp/intelligence-store.ts`: persistência JSON em `Global.Path.state/mcp-intelligence/registry.json` (cache de registry/hashes/metrics, record de resultado de tool).

### Integração real (router MCP existente, preservado)
- `packages/core/src/tool/plugin/mcp-router.ts` mantém `mcp_status/mcp_activate/mcp_deactivate/mcp_focus/mcp_focus_session/mcp_suggest` e adiciona progressive discovery:
  - `mcp_search_tools` (CATALOG: busca por intenção, sem schema completo)
  - `mcp_get_tool_details` (INSPECT: schema sob demanda)
  - `mcp_list_active_tools` (ativos por sessão + tokens estimados)
  - `mcp_call_tool` (EXECUTE: roteia por server+tool, ativa na sessão se preciso, registra sucesso/falha no store)
- Indexação/cache atualizado no search (recordServers/hash). Sessão MCP isolada já existente (`mcp-sessions/<session>.json`) preservada.

### Preservado
`packages/core/src/mcp/{index,lazy,focus}.ts`, config/schema `mcp.lazy/autoBudget/router`, tool runtime MCP, sem DB migration.

## Testes (comprovados)
```bash
cd packages/core
bun test test/mcp-intelligence.test.ts
bun test test/mcp-intelligence.test.ts test/mcp-preflight.test.ts test/mcp-oauth.test.ts test/mcp-events.test.ts test/tool-mcp-events.test.ts test/mcp-attach.test.ts
```
Engine: **25 pass / 0 fail** (40 MCPs simulados; Python debug; JS; docs; SQL; file ops; web; mudança de contexto; 2 sessões isoladas; server indisponível/status; hash/schema change invalida; pinned; in-flight; falha/approval; lexical sem embeddings; cache registry upsert; hash list_changed; budget; descrições similares/nomes diferentes; baixa confiança defer; camadas catalog/inspect compact schema; exclusão manual; métricas). Regressão MCP alvo: **94 pass / 0 fail** (6 arquivos).

## UI (mínima, real)
- `packages/app/src/settings/workspaces/project-extensions.tsx`: bloco "MCP Intelligence (progressive discovery)" na aba MCPs (mostra conectados/catalogados na sessão + fluxo Catalog→Inspect→Execute e comandos de controle). Sem build.

## Limites honestos (não fingidos)
- Embeddings locais externos não integrados (o motor funciona sem; usa lexical+proxy semântico determinístico). 
- `notifications/tools/list_changed` do SDK não tem hook dedicado no core MCP; invalidation é por hash/index refresh no router/store (equivalente funcional no fluxo suportado).
- Painel web completo (inspector de decisões por item/tokens antes-depois por request/sessões em tempo real) é mínimo; base de dados/engine está pronta para ligar.
- Sem E2E real com 40 servidores MCP vivos neste ambiente; validação por harness unitário/simulado + testes MCP existentes.
