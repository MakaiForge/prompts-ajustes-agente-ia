# AST / Refatoração Estrutural

## Objetivo
Buscar e reescrever código por estrutura (AST), não por texto frágil.

## ast-grep (sg)
- Repo: https://github.com/ast-grep/ast-grep (MIT, Rust).
- Busca por padrão AST, regras YAML, rewrite.
- Uso típico: `sg -p 'pattern' -l ts`, regras em `sgconfig.yml`.
- Bom para refactors mecânicos seguros; confirmar match antes de aplicar.

## No Makai
- Preferir `ast-grep` local quando instalado; fallback para `rg` + revisão manual.
- Não inventar flags/APIs: verificar `sg --help` no ambiente.
