# Arquitetura & Análise

## Objetivo
Entender estrutura real antes de mudar.

## Como funciona
1. Mapear entrypoints, pacotes, camadas, boundaries.
2. Identificar dependências reais (imports), ciclos, hubs.
3. Medir coesão/acoplamento; localizar responsabilidades misturadas.
4. Propor extração incremental com interfaces estáveis.

## Heurísticas
- Não dividir por tamanho; dividir por responsabilidade.
- Preferir módulos com API pequena e dependências explícitas.
- Ciclo = sintoma; corrigir invertendo dependência/extraindo contrato.
- Mudança estrutural: plano + testes + migração incremental.

## Ferramentas
- `dependency-cruiser` para grafo/regras (JS/TS). Verificar licença/config antes.
- `rg`/ast-grep para evidência de uso.
