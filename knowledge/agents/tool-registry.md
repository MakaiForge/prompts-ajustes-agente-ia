# Registro de Ferramentas

## Nativa (Code Mode plugin)
- Definir schema de input/output (Schema/Effect).
- `editor.add({ name, description, input, output, options:{namespace,codemode}, execute })`.
- Falhas via `ToolFailure`/`Tool.Error`.
- Usar para integração profunda/local.

## Nativa (direta)
- Ferramentas core existentes (read/edit/grep/shell/webfetch/websearch...) seguem runtime do tool.

## MCP
- Usar quando serviço externo/isolado (Playwright MCP, SearXNG gateway, Crawl4AI, repomix MCP).
- Config em `mcp` do config; não expor segredos.

## Decisão
- Local/determinístico/rápido -> nativa.
- Externo/pesado/browser/container -> MCP ou serviço opcional.
