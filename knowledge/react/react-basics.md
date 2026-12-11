# React Basics para o MakaiUI

## Objetivo

Entender React patterns usados no MakaiUI (Electron + React 19) para criar e manter componentes de interface.

## Conceitos-chave

- **JSX**: Sintaxe de template para descrever a UI. Elementos React são funções, não strings.
- **Props**: Passagem de dados de pai para filho via argumento objeto. Imutáveis no componente filho.
- **Estado (State)**: Dados mutáveis do componente que触发 re-renders quando atualizados (`useState`).
- **Ciclo de vida**: Fases de montagem, atualização e desmontagem do componente. Em React 18+, gerenciado principalmente via hooks (`useEffect`).
- **Hooks principais**:
  - `useState` — estado local do componente
  - `useEffect` — side effects (busca de dados, event listeners, cleanup)
  - `useContext` — acesso a contextos globais sem prop drilling
  - `useRef` — referência mutável persistente entre renders (DOM refs, valores sem trigger de re-render)
  - `useMemo` — memoização de cálculos caros entre renders
  - `useCallback` — memoização de funções para evitar re-criações desnecessárias
- **Componentes funcionais vs classes**: Todos os componentes no MakaiUI são funcionais. Classes são legado e não devem ser usadas em novo código.
- **React 18+ patterns**: Concurrent features, automatic batching, Suspense for data fetching.
- **React Router (TanStack Router)**: File-based routing com `createFileRoute`, `useNavigate`, `useSearch` para navegação type-safe.

## Como funciona

O padrão para criar componentes no MakaiUI segue estas convenções:

1. Componentes funcionais TypeScript (`.tsx`) em `src/renderer/components/`
2. Props tipadas com interfaces explícitas
3. Estado local com `useState` para UI state, Jotai atoms para estado global
4. Side effects com `useEffect` e função de cleanup (retorno da função)
5. Rotas definidas como arquivos em `src/renderer/routes/` usando TanStack Router
6. Componentes compartilhados exportados de `index.ts` barrels

## Ideias reutilizáveis

- **Composição sobre herança**: Componentes compõem funcionalidade via children e props, não via class inheritance.
- **Hooks customizados para lógica reutilizável**: Extrair lógica repetida em hooks customizados (ex: `use-wallpaper-grid.ts`, `use-filter.ts`).
- **Jotai atoms para state global**: Estado compartilhado entre componentes definido em `contexts/` como atoms Jotai, não via Context API manual.
- **Error Boundaries**: Componentes de boundary para capturar erros de renderização e exibir UI de fallback.

## O que NÃO se aplica

- **React class components**: Legado. O MakaiUI usa apenas componentes funcionais com hooks.
- **Redux**: Não usado no projeto. O MakaiUI usa Jotai para gerenciamento de estado global.
