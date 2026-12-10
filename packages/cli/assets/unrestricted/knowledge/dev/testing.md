# Testes e Regressão

## Regras
- Descobrir runner real (package.json/Makefile/pyproject/go.mod).
- Rodar teste focado antes do suite completo.
- Bugfix: reproduzir, testar, corrigir, re-testar.
- Não afirmar que passou sem executar.

## Padrões
- JS/TS: `bun test`/`npm test`/`vitest`/`jest` conforme projeto.
- Python: `pytest`.
- Go: `go test ./...`.
