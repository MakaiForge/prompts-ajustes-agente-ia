# prompts-ajustes-agente-ia

Repositório de prompts, regras, knowledge packs e manifestos para agentes Makai/OpenCode.

## Objetivo
- Centralizar prompts e ajustes de agentes.
- Registrar auditorias e melhorias (fork, UI, runtime, update).
- Publicar manifestos versionados para update/download/sync.
- Permitir que o sistema de update baixe prompts/docs/knowledge aprovados.

## Estrutura
- `prompts/system/` — prompts de sistema e regras de execução.
- `prompts/agents/` — prompts por agente.
- `prompts/tasks/` — prompts de tarefas (auditoria, release, github, etc.).
- `docs/audits/` — auditorias técnicas.
- `docs/releases/` — notas de release/build.
- `knowledge-packs/` — pacotes de knowledge para sync.
- `manifests/` — manifestos de release/update (JSON).
- `scripts/` — scripts de validação/publicação.

## Regras
- Sem segredos/tokens/senhas.
- Toda mudança com nota em `docs/releases/`.
- Manifesto deve conter versão, canal, sha256, arquivos e alvo.
- Push só quando autorizado.
