# Git Workflow for MakaiCode

## Objetivo
Definir o fluxo de trabalho Git adotado pelo projeto MakaiCode, especificando as branches, convenções de commit e regras de integração para manter a estabilidade do código.

## Conceitos-chave
- **Branches**: main (produção), dev (integração), feature/*, fix/*, refactor/*
- **Commit Convention**: `<type>(<scope>): <subject>` com body e footer opcionais
- **Integration**: mudanças de feature são mergeadas em `dev`, só produção vai para `main`
- **Branch Naming**: nomes curtos (no máximo 3 palavras), hífen, sem prefixos como `feat/` ou `fix/`

| Branch | Purpose |
|---|---|
| main | Stable, production-ready |
| dev | Development integration |
| feature/* | New features (e.g., feature/fbo-pool) |
| fix/* | Bug fixes (e.g., fix/device-lost) |
| refactor/* | Structural changes |

**Commit Types:**
- `feat` — nova funcionalidade
- `fix` — correção de bug
- `refactor` — mudança estrutural sem mudança de comportamento
- `docs` — documentação apenas
- `test` — adição ou correção de testes
- `perf` — melhoria de performance

**Makai-Specific Rules:**
- Mudanças em `Cargo.toml` → commit como `chore(deps)`
- Mudanças em shaders (preprocessor) → `feat(preprocessor)` ou `fix(preprocessor)`
- Mudanças em UI (Electron) → `feat(ui)` ou `fix(ui)`

## Como funciona
1. Criar branch de feature a partir de `dev`: `feature/fbo-pool` ou `fix/device-lost`
2. Fazer commits locais seguindo o formato convencional
3. Push da branch de feature e abrir Pull Request para `dev`
4. Code review pelo time — aprovar para merge em `dev`
5. Após estabilização em `dev`, fazer merge de `dev` em `main` para release
6. Para urgentes em produção, criar branch `fix/urgent` diretamente a partir de `main` e mergear diretamente

## Ideias reutilizáveis para MakaiCode
- O workflow é simples e funcional para um projeto de tamanho médio — não precisa de branching strategy complexa como GitFlow
- A separação main/dev/feature permite que desenvolvimento ativo nunca quebre a build de produção
- Ao adicionar novos módulos (ex.: `compat/`), criar convenções de branch específicas se necessário (ex.: `compat/add-shader-preprocessor`)

## O que NÃO se aplica
- Não se aplica a branches de release (o MakaiCode não tem ciclo de release separado — dev → main é direto)
- Não se aplica a hotfix branches (para isso usar `fix/*` a partir de `main` e mergear de volta em `dev` também)
- Não se aplica a rebase interativo ou squash merges (escolha do desenvolvedor, não é regra do projeto)
