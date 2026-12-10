# Melhorias: comparação e plano do melhor agente local

## Objetivo
O que fontes mais poderosas fazem, o que vale trazer para o Makai, e o plano para o agente local
mais útil possível.

## Fontes comparadas
- Agentes vendorizados em `docs/agent-sources/` (ver `INDEX.md`): opencode-unrestricted, FerroxLabs,
  zero (Twigpine), opend-ai, lordon1a, kzheart, Unleashed, BitJacker.
- openbot (CopilotKit) v1.2.12: outcomes explícitos (OUTCOME_UNKNOWN, ALREADY_WAITING), steps
  paralelos com parada no primeiro erro, retry de pass 401.
- Claude Agent SDK / Claude Code: categorias de tool, hooks (`onFailure: block`), best practices
  ("diga o que ele não consegue ver, dê um check para rodar, reforce regras sem exceção").
- SWE-agent (ACI): linter ao editar, saída concisa e semântica, comandos que ensinam o próximo passo.
- Harnesses 2026 (truefoundry, datacamp): filesystem, delegação de subagente, context engineering,
  memória persistente, skills, execução sandbox, human-in-the-loop.

## O que é interessante lá e vale trazer
1. **Outcomes explícitos** (openbot) → taxonomia de resultado de tool: unknown/waiting/after-failure.
2. **Hooks com bloqueio** (Claude Code) → ação automática no `execute.after` (lint, teste, rollback).
3. **Linter ao editar** (SWE-agent) → validar sintaxe/typecheck logo após `edit`/`write`.
4. **Context engineering** → compactação ciente de objetivo + memória (já há `automation/`, `kv/`).
5. **Skills sob demanda** (já existe `skill/`) → empacotar os protocols como skills.
6. **Sandbox de execução** → `process-daemon`/container já existente; expor política.
7. **Human-in-the-loop** (já existe `permission/` + `question`) → approvals para ações de escrita.

## O que já temos no Makai (não reinventar)
- 40+ tools, subagentes, code mode, MCP router, skills, automation, permission, worktree, snapshots,
  compactação, websearch, artifacts, image/video generate.
- Timeout por tool no executor (`packages/core/src/tool.ts`) e helper de fallback (`script/tool-fallback.ts`).

## Plano do melhor agente local (prioridade)
1. **Progresso visível**: UI de progresso do bootstrap em tempo real + status/tempo da tool.
2. **Resiliência**: fallback automático só entre tools idempotentes; erro claro de idempotência (feito).
3. **Verificação embutida**: lint/typecheck automático após edição (hook `execute.after`).
4. **Regras vivas**: protocols como skills; `tool-usage.md` por classe.
5. **Contexto**: compactação ciente de objetivo, memória de decisões.
6. **Aprovações**: `ask` para escrita fora do workspace.
7. **Menos MCP, mais foco**: ativar por domínio (`mcp_focus`) em vez de carregar tudo.

## O que NÃO trazer
- Fallback cego entre tools de escrita (duplica efeito).
- Personas/jailbreaks sem ganho técnico.
- Multi-tenant/SaaS corporativo (não encaixa no uso local).