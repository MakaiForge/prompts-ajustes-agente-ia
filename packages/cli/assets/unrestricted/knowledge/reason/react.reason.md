# React — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Gerenciar UI declarativa que reage a dados que mudam. React resolve isso com componentes + estado + re-render. O problema principal é EVITAR re-renders desnecessários sem complicar o código.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Jotai atoms | Leve, sem boilerplate, TypeScript | Pode atomizar demais | Estado global pequeno/médio |
| TanStack Query | Cache, invalidação, mutations automáticas | Overhead se poucas queries | Dados de servidor/IPC |
| useState local | Simples, sem dependências | Prop drilling, estado duplicado | Estado de componente isolado |
| useReducer | Lógica complexa de estado centralizada | Boilerplate, tipagem verbosa | Múltiplos estados relacionados |
| Context | Evita prop drilling | Re-render全局, performance | Temas, auth, providers |

**Ver**: `knowledge/react/`, `knowledge/js-ts/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `electron/` — porque React roda no renderer e se comunica via tRPC
- `testing/` — porque componentes precisam de teste (Vitest + Testing Library)
- `performance/` — porque re-renders desnecessários matam performance
- `css/` — porque estilo de componente (Tailwind, CSS modules) afeta a arquitetura
- `js-ts/` — porque TypeScript + React = types seguros
- `reason/electron.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: "Eu vou usar Jotai pra tudo"
**Sintoma**: 20+ atoms globais, componente re-renderiza quando QUALQUER atom muda
**Causa**: Estado global como solução padrão
**Solução**: Estado LOCAL primeiro, global só quando necessário (2+ componentes distantes)

**Anti-padrão**: useEffect sem dependências
**Sintoma**: "Meu componente renderiza 5 vezes"
**Causa**: useEffect com array de dependências vazio ou faltando
**Solução**: ESLint `react-hooks/exhaustive-deps` obrigatório

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Componentes puros? (mesmo props → mesmo output)
- [ ] useEffect tem dependências corretas? (ESLint rule)
- [ ] Jotai atoms são granulares o suficiente? (não 1 atom gigante)
- [ ] Lazy loading com Suspense? (React.lazy + Suspense boundary)
- [ ] Error boundaries nos pontos de falha?
