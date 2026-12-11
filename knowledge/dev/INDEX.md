# Dev Engine — Knowledge

## Objetivo
Ferramentas e metodologia para entender, modularizar, refatorar e testar projetos de software grandes.

## O que existe
| Arquivo | Quando consultar |
|---|---|
| `architecture.md` | mapear módulos, fronteiras, acoplamento |
| `modularization.md` | dividir app grande com segurança |
| `ast-analysis.md` | busca/refactor estrutural (ast-grep) |
| `testing.md` | rodar/gerar testes, regressão |
| `debugging.md` | investigação sistemática de bugs |
| `repomix.md` | empacotar repo para contexto/LLM |

## Ferramentas relacionadas (planejadas/nativas)
`dev.inspect_project`, `dev.analyze_architecture`, `dev.map_dependencies`, `dev.find_circular_dependencies`, `dev.find_dead_code`, `dev.find_duplicate_code`, `dev.analyze_complexity`, `dev.inspect_ast`, `dev.structural_search`, `dev.structural_replace`, `dev.refactor_module`, `dev.extract_module`, `dev.generate_tests`, `dev.run_tests`, `dev.analyze_logs`, `dev.inspect_git_diff`, `dev.generate_documentation`, `dev.pack_repository`, `dev.count_tokens`, `dev.generate_session_summary`.

## Skills
`software-architecture`, `code-modularization`, `systematic-debugging`, `test-driven-development`, `code-review`, `repository-analysis`.

## Dependências
- repomix (CLI/MCP, MIT) — pack de repositório.
- ast-grep (CLI/Rust, MIT) — AST search/rewrite.
- dependency-cruiser (Node, MIT) — grafo/ regras de dependência.
