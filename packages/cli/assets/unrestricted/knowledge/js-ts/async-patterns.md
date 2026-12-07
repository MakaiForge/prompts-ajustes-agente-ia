# Async Patterns in TypeScript

## Objetivo
Padrões para código assíncrono seguro em TypeScript, relevante para Electron (IPC tRPC) e MakaiCode.

## Conceitos-chave
- `Promise<T>` e `async/await` como padrão
- `Promise.all` para paralelismo — erro no primeiro reject
- `Promise.allSettled` para executar tudo independente de falha
- `Promise.race` para timeouts
- `AbortController` para cancelamento de promises
- Error handling com `try/catch` em async functions

## Como funciona
1. IPC tRPC retorna promises — sempre tratar como async
2. Para múltiplas chamadas independentes, usar `Promise.allSettled` e verificar cada resultado
3. Para timeouts em chamadas IPC, envolver em `Promise.race` com um timeout

### Timeout pattern
```ts
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), ms)
    ),
  ])
}
```

## Ideias reutilizáveis
- Sempre capturar erros de promises com try/catch — promises não rejeitadas crasham o processo no Electron
- Usar `AbortController` para cancelar queries pendentes quando o componente desmonta (React)
- Preferir `Promise.allSettled` sobre `.catch()` quando múltiplas operações são independentes

## O que NÃO se aplica
- Não usar `.then().catch()` em cascata — preferir async/await com try/catch
- Não usar `void` como tipo de retorno em funções que retornam promises — retornar `Promise<void>` explícito
