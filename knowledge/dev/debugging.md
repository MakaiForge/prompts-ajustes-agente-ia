# Debugging Sistemático

## Fluxo
1. Reproduzir.
2. Ler erro/log completo (oráculo).
3. Isolar camada (input, estado, integração, ambiente).
4. Formular hipótese única.
5. Provar com evidência (log/trace/teste).
6. Corrigir mínimo.
7. Re-testar e checar regressão.

## Regras
- Não corrigir por chute.
- Não repetir tentativa já falha (registrar).
- Verificar rota real de execução/config.
