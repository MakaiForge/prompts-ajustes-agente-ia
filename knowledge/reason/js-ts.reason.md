# JS/TS — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
JavaScript é flexível demais. TypeScript adiciona grades mas não resolve design fraco. O problema é equilibrar a produtividade do JS com a segurança do TS sem cair em tipos complexos demais.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| strict: true (TS) | Máxima segurança de tipos | Código mais verboso | Projetos grandes (>10k linhas) |
| strict: false (TS) | Migração gradual | Tipos inseguros, `any` escapa | Projetos legados JS→TS |
| Zod runtime validation | Tipos em runtime + compile-time | Duplicação de schema | Dados externos (IPC, API) |
| JSDoc (JS puro) | Zero build step, documentação | Sem verificação em tempo real | Scripts pequenos |

**Ver**: `knowledge/js-ts/`, `knowledge/testing/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `react/` — porque React + TS exige padrões específicos (tipagem de props, hooks)
- `electron/` — porque IPC tRPC depende de tipos compartilhados
- `api/` — porque Zod schemas são compartilhados entre frontend e backend
- `testing/` — porque tipos ajudam testes (mock tipado)
- `reason/react.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `as any` como soluçao rápida
**Sintoma**: 50+ ocorrências de `as any` na codebase
**Causa**: "Depois eu tipizo direito"
**Solução**: `eslint @typescript-eslint/no-explicit-any: error`

**Anti-padrão**: Tipos complexos demais
**Sintoma**: `type Foo = Bar<Baz<Qux>> extends ... ? ... : never`
**Causa**: Tentar TS avançado onde uma validação simples bastaria
**Solução**: Preferir Zod + type inference a tipos condicionais complexos

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `strict: true` no tsconfig?
- [ ] `no-explicit-any` no ESLint?
- [ ] Todos os imports resolvem? (`tsc --noEmit` passa)
- [ ] barrel files (`index.ts`) exportam o necessário sem re-export circular?
