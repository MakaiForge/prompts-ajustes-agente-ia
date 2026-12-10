# MCP Intelligence Engine — como usar (regras operacionais)

## Quando usar
- Há muitos MCPs/servidores ou dúvida de qual ferramenta MCP serve: use descoberta progressiva (não carregue/dumpe schemas de tudo).
- Mudou o assunto da conversa: reavaliar ferramentas (não manter MCP antigo ativo por inércia).

## Fluxo obrigatório (Catalog → Inspect → Execute)
1. **CATALOG** — `mcp_search_tools({query})`: busca por intenção (pt/en). Retorna matches compactos (server/tool/score/razão/tokens). Sem schema completo.
2. **INSPECT** — `mcp_get_tool_details({server,tool})`: carrega schema/parâmetros só da ferramenta escolhida.
3. **EXECUTE** — `mcp_call_tool({server,tool,arguments})` (roteador; valida/ativa na sessão/mede resultado) OU chame a tool MCP já ativa pelo nome dela se estiver exposta.
4. **Estado** — `mcp_list_active_tools()` / `mcp_status()` para ver ativos por sessão e custo estimado.

## Ativação/desativação
- `mcp_activate`/deactivate`/focus/focus_session` continuam válidos; prefira conjunto mínimo por tarefa/sessão.
- Não desativar servidor com chamada em andamento; pinned/manual não é removido automaticamente.
- Duas sessões não compartilham seleção acidentalmente (isolamento por sessão).

## Budget/segurança
- Respeitar budget de contexto: não pedir schema de tudo; inspecionar só o necessário.
- Respeitar permissões; tool destrutiva/REQUIRES_APPROVAL => não auto-executar sem confirmação/política.
- Não confiar cegamente em descrição de servidor; mudanças de schema/hash => reindexar/revisar.

## Fontes reais (código)
- Engine: `packages/core/src/mcp/intelligence.ts`
- Store/cache: `packages/core/src/mcp/intelligence-store.ts` (`Global.Path.state/mcp-intelligence/registry.json`)
- Router/tools: `packages/core/src/tool/plugin/mcp-router.ts`
- Sessões MCP: `~/.config/opencode/mcp-sessions/<session>.json`
- Doc: `docs/MCP-INTELLIGENCE-ENGINE.md`
