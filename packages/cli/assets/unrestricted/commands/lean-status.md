---
description: Verifica status do Lean/elan/lake/uv e do MCP lean-lsp
---

Diagnóstico Lean (somente leitura):

!`command -v elan lean lake uv uvx rg git 2>&1 | sed 's#^#found: #' || true`

!`(elan --version 2>&1 || echo "elan: ausente"); echo "---"; (lean --version 2>&1 || echo "lean: ausente"); echo "---"; (lake --version 2>&1 || echo "lake: ausente"); echo "---"; (uvx --version 2>&1 || echo "uvx: ausente")`

Resuma: instalado/ausente, versão, e se `lean-lsp-mcp` pode rodar via `uvx lean-lsp-mcp`. Não instale nada sem pedir.
