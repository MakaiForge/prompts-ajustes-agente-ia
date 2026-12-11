# Lean 4 / Makai Code Auditor (integração)

## Estado
- MCP `lean-lsp` registrado em `makai.jsonc` (desabilitado por padrão, opcional). Comando: `uvx lean-lsp-mcp` (stdio local).
- Ferramentas nativas read-only Code Mode: `tools.audit.scan_repo`, `tools.audit.grep_evidence`, `tools.audit.knowledge_consistency`, `tools.audit.dependency_surface`, `tools.audit.security_surface`, `tools.audit.change_impact`, `tools.audit.make_report`.
- Comandos: `/lean-status`, `/lean-verify`, `/audit-repo`, `/audit-knowledge`.

## Regras
- Lean é opcional: ausência não bloqueia Makai.
- Não afirmar prova formal para TS/JS/Python/Markdown. Lean só para artefatos/propriedades Lean.
- Auditoria padrão = somente leitura. Sem modificar AGENTS/Knowledge/código/credenciais sem autorização.
- Antes de auditar código recém-criado, perguntar escopo (`arquivo`/`patch`/`projeto`).
- Relatório deve incluir: analisados/não analisados, achados, evidência (arquivo:linha), severidade, recomendação, confiança, limitações.

## Ferramentas Lean MCP (quando disponíveis)
Usar apenas as expostas pela versão instalada: diagnostics, file_outline, hover_info, references, run_code, code_actions, verify, build, local_search, loogle, leansearch, leanfinder, goal, term_goal, profile_proof.
