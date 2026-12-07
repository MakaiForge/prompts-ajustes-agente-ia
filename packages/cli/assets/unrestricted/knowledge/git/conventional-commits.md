# Conventional Commits — Quick Reference

## Objetivo
Padronizar o formato de mensagens de commit no projeto MakaiCode para automatizar changelogs, versionamento e permitir navegação clara do histórico de mudanças.

## Conceitos-chave
- **Formato**: `<type>[(<scope>)]: <description>` seguido de body opcional
- **Types válidos**: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`
- **Scope**: área do projeto afetada (opcional, mas recomendado para projetos grandes)
- **Scope do MakaiCode**: rust, ui, preprocessor, effect, runtime, desktop, config, test
- **Exemplos**: `feat(rust): add effect graph with FBO pool`, `fix(rust): handle device lost without crash`, `refactor(preprocessor): split glsl2wgsl into 3 modules`, `docs: add knowledge base for wallpaper engine`, `chore(deps): update wgpu to latest version`

## Como funciona
1. Antes de cada commit, determinar o type correto baseado no que a mudança faz (não como ela foi implementada)
2. Escolher o escopo (módulo/área afetada) entre os scopes definidos para MakaiCode
3. Escrever uma descrição curta no imperativo (ex.: "add", "fix", "refactor")
4. Se a mudança for complexa, adicionar body e footer com contexto adicional
5. Validar que a mensagem segue o formato antes de commitar
6. Os exemplos acima servem como modelo — cada commit deve seguir um deles ou um formato similar

## Ideias reutilizáveis para MakaiCode
- Os scopes podem ser expandidos automaticamente conforme novos módulos são criados (ex.: ao adicionar `compat/`, adicionar scope `compat`)
- O hook de commit ou linter pode validar o formato para impedir commits que não seguem o padrão
- Mensagens de commit bem formatadas permitem gerar changelogs automáticos que mapeiam exatamente quais áreas foram afetadas em cada release

## O que NÃO se aplica
- Não se aplica a títulos de Pull Request (embora possam seguir o mesmo padrão, PRs geralmente têm escopo mais amplo)
- Não se aplica a mensagens de merge commit (geralmente geradas automaticamente pelo git)
- Não se aplica a tags de release (versionamento semântico segue regras próprias, não conventional commits)