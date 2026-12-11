# Modularização Inteligente

## Fluxo
1. Inspecionar projeto e entrypoints.
2. Mapear módulos e dependências.
3. Achar acoplamentos/ciclos/responsabilidades misturadas.
4. Identificar componentes reutilizáveis.
5. Propor modularização + riscos de regressão.
6. Plano incremental (pequenos PRs/passos).
7. Implementar só após aprovação quando estrutural.
8. Rodar testes; verificar melhoria.

## Regras
- Preservar comportamento.
- Introduzir adaptadores/ports quando separar camadas.
- Nunca reescrever tudo sem necessidade.
