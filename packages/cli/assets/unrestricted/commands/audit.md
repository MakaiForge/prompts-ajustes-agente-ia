---
description: Makai Verification Center (auditoria read-only por evidências)
---

Abra o fluxo de auditoria Makai (read-only).

Antes de iniciar, pergunte ao usuário (se não estiver explícito):
- alvo/escopo: `arquivo` / `patch` / `projeto`
- tipo: `repo`, `knowledge`, `arquitetura`, `dependências`, `segurança`, `impacto`, `lean`

Depois execute somente o escopo confirmado.
Use ferramentas: `audit.scan_repo`, `audit.grep_evidence`, `audit.knowledge_consistency`, `audit.dependency_surface`, `audit.security_surface`, `audit.change_impact`, `audit.make_report` (Code Mode) e/ou leitura read-only.
Para Lean, use `/lean-status` e MCP lean-lsp apenas quando aplicável.

Retorne: analisados/não analisados, achados, evidência (arquivo:linha), severidade, recomendação, confiança, limitações.
