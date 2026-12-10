# dev-intel MCP

Makai Development Intelligence (fork). Local-first, real execution.

## Tools
- `dev_audit_project` — inventário técnico (linguagens, manifests, git, MCPs/agents, TODOs).
- `dev_repo_map` — mapa estrutural + símbolos/imports (rg).
- `dev_search_code` / `dev_search_symbols` — busca por texto/símbolo (rg/grep).
- `dev_diagnostics` — roda analisadores disponíveis (ruff/pyright/biome/eslint/tsc/semgrep/git) com timeout; reporta missing vs output; **não afirma correção sem reexecução com evidência**.
- `dev_fix_preview` — diff unificado de substituição proposta (**não aplica**).
- `dev_memory_put/get/list/search` — memória persistente JSONL em `$MAKAICODE_DATA_DIR/dev-intel/memory/<project>/<category>/`.
- `dev_learning_record/list` — aprendizado baseado em evidência; `confirmed` só com `evidence`.
- `dev_tool_registry` — catálogo/índices MCP + mcps instalados.
- `dev_tool_status` — presença de ferramentas dev no PATH.

## Segurança
- Read-only sobre arquivos do projeto; escrita apenas em `$MAKAICODE_DATA_DIR/dev-intel/`.
- Sem comandos git destrutivos; execuções com timeout.
