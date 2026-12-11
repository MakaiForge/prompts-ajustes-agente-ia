---
description: Auditoria read-only do repositório (evidências + relatório)
---

Faça auditoria READ-ONLY do repositório.
Antes de iniciar varredura pesada, confirme com o usuário o escopo (`arquivo`/`patch`/`projeto`) se o contexto for código recém-criado.

Use ferramentas disponíveis (Code Mode `tools.audit.scan_repo`, `tools.audit.grep_evidence`, `tools.audit.knowledge_consistency`, `tools.audit.make_report` quando presentes; ou grep/read/glob).
Retorne: arquivos analisados/não analisados, achados com evidência (arquivo:linha), severidade, recomendação, confiança, limitações. Não afirme erro sem evidência.
