---
description: Verificação Lean (usa lean-lsp MCP quando disponível)
---

Objetivo: verificação formal com Lean 4.

1. Confirme se o alvo é código/propriedade formalizável em Lean (não TS/JS/Python comum).
2. Verifique se `lean-lsp` MCP/Lean está disponível (`/lean-status`). Se ausente, informe instalação (`elan` + `uvx lean-lsp-mcp`) e não finja prova.
3. Se disponível, use ferramentas MCP Lean reais (diagnostics/goal/term_goal/verify/build conforme expostas). 
4. Retorne resultado com evidências, limitações e o que NÃO foi provado.
