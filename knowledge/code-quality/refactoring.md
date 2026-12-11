# Refactoring Patterns

## Objetivo
Fornecer um guia prático para refatoração segura no MakaiCode engine, cobrindo quando refatorar, como executar e exemplos concretos já aplicados ao projeto.

## Conceitos-chave
- **Critérios de trigger**: função > 300 linhas, arquivo > 500 linhas, módulo com 3+ responsabilidades, tipo com > 5 campos, lógica repetida em 2+ lugares
- **Safe Refactoring Steps**: testes primeiro → menor mudança possível → rodar testes → commit claro → review
- **Rename with Confidence**: extrair com nome claro antes de renomear, usar `grep -rn` para verificar referências
- **MakaiCode Refactors Realizados**: pipeline.rs, layer.rs, glsl2wgsl.rs, dialect.rs — todos reduzidos significativamente

## Como funciona
1. Identificar o trigger (função longa, módulo com múltiplas responsabilidades, etc.)
2. Se não existirem testes, escrever testes para a funcionalidade antes de refatorar
3. Fazer a menor mudança que resolva o problema (extract method, extract file, etc.)
4. Executar `cargo test` e `bun run build` após cada mudança
5. Commitar com mensagem no formato `refactor(module): o que foi refatorado e por quê`
6. Revisar o diff antes de mergear

## Ideias reutilizáveis para MakaiCode
- Os 4 refactors já aplicados (pipeline.rs 995→324, layer.rs 322, glsl2wgsl.rs 752→74, dialect.rs 490→300) servem como prova de que o processo funciona — referenciá-los ao treinar novos colaboradores
- Antes de cada fase de refactoring do MakaiCode, atualizar o `AGENTS.md` com as mudanças estruturais resultantes
- O processo de split em módulos deve preservar compatibilidade do IR entre `compat` e `renderer` — nunca quebrar a boundary sem atualizar o IR

## O que NÃO se aplica
- Não se aplica a refatoração de UI (React components do Electron seguem suas próprias regras)
- Não se aplica a refatoração de configuração (Cargo.toml, package.json, vite.config.mts)
- Não se aplica a remoção de funcionalidades (isso é decisão de produto, não refatoração)
