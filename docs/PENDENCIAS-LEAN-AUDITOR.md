# Pendências — Lean 4 / lean-lsp-mcp / Makai Code Auditor

Status: **ABERTO** (não implementado). Próxima build/IA deve continuar por aqui.

## Regra já aplicada (agente)
- Antes de usar ferramenta de auditoria/análise sobre código recém-criado (Code Auditor, Lean/LSP verify, varredura arquitetura/deps/segurança do patch), a IA deve perguntar ao usuário se quer rodar e qual escopo (`arquivo`/`patch`/`projeto`). Ver `AGENTS.md` e `knowledge/protocols/confirmacao-entendimento.md`.

## Escopo solicitado (pendente)
### Lean 4 (runtime opcional, não bloquear Makai)
- [x] Bootstrap: detecta `uv/uvx` e `elan/lean/lake` (user-space, sem sudo), tenta instalar se faltar (manifest `user-deps`: uv install script + elan-init). Retry com janela para evitar spam.
- [x] PATH do processo inclui `~/.local/bin` e `~/.elan/bin` no bootstrap.
- [x] Lean opcional (não bloqueia Makai). Mathlib não embutido.
- [ ] Diagnóstico UI/CLI mais completo (versões, projeto Lean detectado, toolchain por projeto).
- [ ] Gerenciar atualização controlada de toolchains/projetos Lean.

### lean-lsp-mcp (MCP real)
- [x] MCP `lean-lsp` registrado nos defaults distribuídos (`packages/cli/assets/opencode-defaults/mcp-index.json` + `opencode-defaults/opencode.jsonc`, `enabled:false`, `uvx lean-lsp-mcp`) e no runtime (`runtime/config/makai_coder/makai.jsonc`, disabled, timeout startup 120000ms). Sem MCP local em `assets/mcps/` (é externo via `uvx`).
- [x] Comando `/lean-status` e `/lean-verify` (usa MCP real quando disponível; não finge prova).
- [ ] Validar conexão/descoberta/execução real com `uvx` + Lean instalados.
- [ ] Ajustar auto-enable condicionado à presença de uvx+lean (sem quebrar boot).
- [ ] Descrições/guia para agente (quando usar Lean vs auditoria geral).

### Makai Code Auditor (nativo)
- [x] Ferramentas nativas read-only (Code Mode): `audit.scan_repo`, `audit.grep_evidence`, `audit.knowledge_consistency`, `audit.make_report` (evidência/relatório).
- [x] Regra: perguntar antes de auditar código recém-criado (escopo arquivo/patch/projeto).
- [ ] Ferramentas dedicadas completas: `makai_repo_audit`, `makai_knowledge_audit`, `makai_architecture_review`, `makai_consistency_check`, `makai_dependency_audit`, `makai_dead_code_review`, `makai_security_review`, `makai_change_impact`, `makai_improvement_plan`.
- [ ] Rastreabilidade doc->código automatizada e relatório estruturado completo.
- [ ] Modo padrão somente leitura reforçado por permissões/filtros de escrita.

### Agentes especializados (reusar sistema existente)
- [ ] Makai Code Reviewer / Architecture Analyst / Knowledge Auditor / Lean Specialist / Quality Engineer (delegação pelo agente principal; sem processos duplicados).

### UI / comandos
- [ ] MAKAI VERIFICATION CENTER (painel integrado): estado Lean/MCP, projetos, diagnósticos, histórico auditorias, resultados com arquivo/linha/severidade/evidência/recomendação.
- [ ] Chat mostra execução/resultado de ferramentas.
- [ ] Comandos (adaptar ao registro existente): `/lean status|version|diagnose|check|build|errors|verify`, `/audit repo|knowledge|agents|architecture|dependencies|security|changes`, `/knowledge check|contradictions|references|report`.

### Segurança
- [ ] Permissões Makai respeitadas; MCP com caminhos controlados; sem execução arbitrária sem controle; sem segredos em logs.

### Testes/build/docs
- [ ] Testes: Lean detect/MCP connect/discover/exec, projeto Lean mínimo, análise TS/MD, contradição artificial docs, rastreabilidade, permissões, reinício MCP, UI/chat.
- [ ] Build: sem Mathlib no artefato; runtime detecta ausência de Lean e orienta instalação.
- [ ] Docs técnicos: arquitetura, instalação, config, ferramentas, agentes, permissões, troubleshooting, comandos, build, testes.

## Fora de escopo inicial (avaliar depois)
- Lean InfoView (protótipo isolado; não comprometer build principal).
