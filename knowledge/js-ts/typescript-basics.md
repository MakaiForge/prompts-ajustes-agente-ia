# TypeScript Basics

## Objetivo
Entender os fundamentos de TypeScript para escrever código seguro e tipado no projeto MakaiWallpaperEngine.

## Conceitos-chave
- Tipos estáticos com inference
- Interfaces e types (diferenças e quando usar cada)
- Generics para funções e classes genéricas
- Union types e type narrowing
- `as` casts e type assertions seguras
- `unknown` vs `any` — preferir `unknown` sempre

## Como funciona
1. Definir interfaces para dados que vêm do IPC (ex: response de tRPC)
2. Usar `unknown` na entrada e narrow com type guards antes de usar
3. Preferir `interface` para objetos do domain e `type` para unions/intersections
4. Usar generics em hooks e utilities reutilizáveis

### Exemplo de type guard
```ts
function isRpcError(res: unknown): res is RpcError {
  return typeof res === 'object' && res !== null && 'error' in res
}
```

## Ideias reutilizáveis
- Toda resposta de tRPC deve ser tipada — nunca usar `any`
- Usar `satisfies` para validar objetos literais contra um type sem perder a inferência
- Usar `Record<string, unknown>` para dados dinâmicos de configuração
- Evitar `as any` — usar `as unknown` e depois narrow

## O que NÃO se aplica
- Não usar TypeScript para o motor Rust (makaicode/) — ele não usa TS
- Não confundir type assertion (`as`) com type guard (`is`) — type guard é mais seguro
