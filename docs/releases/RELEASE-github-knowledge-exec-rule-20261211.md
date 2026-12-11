# Release/Doc note — GitHub knowledge + regra de execução

- Data: 2026-12-11
- Tipo: docs/knowledge/AGENTS (sem mudança de runtime)

## O que mudou
- Adicionada regra objetiva de execução em `AGENTS.md` (selector -> arquivo -> comando prova -> ação -> teste).
- Adicionada regra para ferramenta faltante (detectar OS, mostrar comando, confirmar antes de instalar, sem pedir senha no chat).
- Criado `packages/cli/assets/unrestricted/knowledge/research/github-ops.md` (fluxo seguro GitHub: git/gh/ssh, auth sem vazar token, remote só com confirmação, push só explícito).
- Criado `packages/cli/assets/unrestricted/knowledge/INDEX-RUSSO.md` (tabela curta tarefa->arquivo->comando).
- Atualizados `knowledge/selector.md`, `knowledge/research/INDEX.md`, `knowledge/INDEX.md` com rota GitHub.

## Causa raiz
- Agente não consultava selector/knowledge antes de decidir "bloqueio" em tarefa GitHub; faltava doc operacional e caminho positivo.

## Validação
- Fluxo testado: `rg` no selector -> leitura `github-ops.md` -> `which git gh ssh` + `git remote -v` + `git status`.
- Resultado real: git/ssh presentes; gh ausente; sem remotes.

## Limitações
- Mudança também aplicada em `~/.config/makai` (instalado); este commit cobre o source do fork.
- Não configura remote/push automaticamente.
