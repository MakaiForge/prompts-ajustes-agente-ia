# Error Handling Patterns in TypeScript

## Objetivo
Padrões consistentes para tratamento de erros em TypeScript, aplicável ao MakaiUI e ao MakaiCode Rust backend.

## Conceitos-chave
- Errors com classes customizadas estendendo `Error`
- Result pattern — retornar `{ success: true, data } | { success: false, error }` ao invés de throw
- Try/catch com error narrowing (`instanceof`, `error.message`)
- Never throw erros em React components — usar error boundaries
- Logging estruturado com campos consistentes

## Como funciona
1. Para IPC tRPC, o renderer catch errors de cada chamada
2. Para erros de renderização no React, usar Error Boundary
3. Para erros internos do MakaiCode Rust, usar padrões do `rust/error-handling-patterns.md` da knowledge existente
4. Nunca propagar erros não tratados para cima no renderer

## Ideias reutilizáveis
- Error classes com código e mensagem: `class RpcError extends Error { code: number }`
- Slogan: "Errors flow down, results flow up" — erros são catch, resultados são propagate
- Registrar erros em `erros.md` com timestamp, arquivo, causa e solução

## O que NÃO se aplica
- Não usar `console.error` como único tratamento — sempre registrar com contexto
- Não confundir runtime errors com type errors — o TS pega type errors em compile time
