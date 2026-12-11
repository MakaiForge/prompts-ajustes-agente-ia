---
description: Auditoria read-only do Knowledge/AGENTS (contradições e refs quebradas)
---

Audite `runtime/config/makai_coder/knowledge/` e `AGENTS.md` (READ-ONLY).
Se for sobre mudanças recém-criadas, pergunte escopo antes de rodar análise pesada.

Procure: refs quebradas, comandos/paths inexistentes, instruções contraditórias/obsoletas, duplicação.
Use `tools.audit.knowledge_consistency` + `tools.audit.grep_evidence` quando disponíveis.
Retorne tabela/relatório com evidências (arquivo:linha), severidade, recomendação e limitações.
