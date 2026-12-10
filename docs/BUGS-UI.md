# Crash da interface: contexto de voz/servidor fora do provider

Data: 2026-12-07
Arquivos corrigidos:
- `packages/app/src/voice/context.tsx`
- `packages/app/src/voice/composer.tsx`
- `packages/app/src/runtime/server/current.tsx`

## Sintoma

O log do app em dev mostrava erros fatais do renderer em sequência:

```
(renderer) › fatal renderer error {
  error: 'Error: Voice context must be used within a context provider
    at Module.use (main.js)
    at VoiceComposer (hmr_patch_39.js)
    at HMRComp.createMemo ...'
}
```

O mesmo padrão apareceu para `Server context`.

## Causa

`VoiceProvider` envolve `props.children` (a UI inteira), e `VoiceComposer`/
`VoiceOverlay` leem esse contexto com `useVoice()`. `createSimpleContext` lança exceção
quando `useContext` não acha o provider. Em hot-reload (HMR), um componente antigo pode
re-renderizar fora da árvore do provider novo, e a exceção derruba o renderer inteiro.

## Correção

Hooks opcionais que degradam em vez de lançar:

```ts
// context.tsx
export const useVoiceOptional = () => useContext(voiceContext.context)
// current.tsx
export const useServerOptional = () => useContext(context.context)
```

`VoiceComposer` e `VoiceOverlay` usam os opcionais:
- a ação de chamada só aparece se `voice` e `server` existirem;
- `syncSession`/`start` só rodam com ambos presentes;
- sem contexto, simplesmente não há UI de voz.

`VoicePanel` continua com `useVoice()` porque só é montado quando o overlay já tinha contexto.

## Verificação

- `bunx tsc --noEmit` em `packages/app` → 0 erros.
- `oxlint` nos arquivos alterados → sem warnings.
- `bun test src/voice src/runtime/server` → 282 pass; as 6 falhas são `jsxDEV not found`
  em testes de render pré-existentes (resolução do Solid sob `bun test`), não relacionadas.

## Pendências

- O ciclo de import `runtime.tsx -> client.tsx -> current.tsx -> runtime.tsx` continua
  existindo (o Vite avisa). Não foi a causa direta do crash, mas vale quebrar.
- I/O pesado (abrir/editar arquivos grandes) ainda roda no renderer; é o próximo candidato
  para worker.
