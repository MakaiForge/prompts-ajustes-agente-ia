# Arquitetura de Agentes (Makai)

## Observado no fork
- Core Effect-based: `packages/core/src/{tool,skill,mcp,session,config,permission,...}`.
- Tools nativas expostas via runtime/plugin; Code Mode tools registradas por `ctx.tool.transform(editor.add(...))` (ex.: `opencode.tool.session-search`).
- Skills: `packages/core/src/skill/{discovery,instructions}.ts`; skills empacotadas em assets.
- MCP: `packages/core/src/mcp/*` e config `mcp`/`mcpServers`.
- Config merge preserva campos não relacionados (ver bootstrap/opencode2api).

## Princípio
Ampliar Makai, não substituir runtime/provedores/sessões.
