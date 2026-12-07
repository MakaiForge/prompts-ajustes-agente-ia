# TypeScript Generics

## Objetivo
Usar generics para criar utilities tipadas e reutilizáveis no MakaiUI e ferramentas auxiliares.

## Conceitos-chave
- Type parameters (`<T>`) para funções genéricas
- Generic constraints (`T extends string`) para limitar tipos válidos
- `Partial<T>`, `Required<T>`, `Pick<T>`, `Omit<T>` — utility types
- `Record<K, V>` para objetos com chaves tipadas
- `infer` em tipos condicionais para extrair tipos de promises e resultados

## Como funciona
1. Utilities de filtro/sort/search usam generics para aceitar arrays de qualquer tipo
2. tRPC router retorna tipos inferidos automaticamente via `infer`
3. Hooks customizados usam generics para serem agnósticos sobre o tipo de dado

## Ideias reutilizáveis
- Sempre adicionar constraints a generics quando possível — evita erros de tipo inesperados
- `Pick` e `Omit` são favoritos para criar props parciais de componentes
- Generic hooks permitem reutilizar lógica de fetch com diferentes tipos de dados

## O que NÃO se aplica
- Não usar generics onde o tipo é fixo — over-engineering para simplicidade
- Não `any` como fallback para generics não inferidos — melhor adicionar constraint
