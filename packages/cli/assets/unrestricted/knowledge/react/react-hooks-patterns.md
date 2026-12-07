# React Hooks Patterns no MakaiUI

## Objetivo

Estabelecer padrões consistentes para hooks customizados no MakaiUI, garantindo código reutilizável e maintainable.

## Conceitos-chave

- **Custom hooks para dados tRPC**: Wrappers que encapsulam chamadas tRPC com estados de loading, error, e data. Ex: `use-wallpaper-list.ts` que chama `trpc.wallpaper.list.useQuery()`.
- **Hooks para filtros/sort/search**: Hooks customizados que gerenciam lógica de filtragem, ordenação e busca de dados, expondo estado e setters.
- **Cleanup em useEffect**: Sempre retornar função de cleanup no `useEffect` para remover event listeners, timeouts, e subscriptions. Evitar memory leaks.
- **Dependencies arrays corretas**: Incluir TODAS as variáveis externas usadas dentro do useEffect no array de dependências. O linter (`eslint-plugin-react-hooks`) deve ser seguido rigorosamente.
- **Hooks para temas (dark/light)**: Hook customizado que lê/sincroniza o tema atual do app, aplicando classes ou variáveis CSS no documento.

## Como funciona

1. Hooks customizados ficam no diretório `hooks/` dentro de cada feature (`interface/Installed/hooks/`, `interface/Workshop/hooks/`, etc.).
2. Todos os hooks exportados seguem a convenção de nome `use-` prefix (ex: `use-wallpaper-grid.ts` exporta `useWallpaperGrid`).
3. hooks de dados tRPC abstraem a camada de comunicação:
   - Encapusulam `useQuery`/`useMutation` do tRPC
   - Gerenciam estados de loading, error, e retry
   - Retornam dados normalizados prontos para uso no componente
4. hooks de UI gerenciam estado visual:
   - Filtros, sort, search
   - Temas (dark/light/steam/hard-light)
   - Modal states, sidebar states
5. hooks de efeito colateral tratam de:
   - Event listeners (resize, scroll, keyboard)
   - Persistência (electron-store sync)
   - Timers e intervals (com cleanup)

## Ideias reutilizáveis

- **Sempre nomear hooks com use- prefix**: Convenção do React que ativa regras de hooks no linter e sinaliza que é um hook customizado.
- **Separar lógica de dados (tRPC) de lógica de UI (state)**: Um hook para fetched data (`useWallpaperList`), outro para UI state (`useFilterState`). Separação de responsabilidades.
- **Customizar hooks por domain**: Cada feature tem seus próprios hooks, não um mega-hook genérico. Facilita testes e reutilização.
- **Composição de hooks**: hooks de alto nível compostos por hooks de baixo nível (ex: `useWallpaperGrid` composto por `useWallpaperList` + `useFilter` + `useSort`).

## O que NÃO se aplica

- **Hooks no estado (rules of hooks violations)**: Nunca chamar hooks dentro de condicionais, loops, ou funções aninhadas. Sempre chamar hooks no nível superior do componente.
- **Chamar hooks de outros hooks que não sejam hooks**: Não importar e chamar hooks de utilitários que não seguem as rules of hooks.
- **Excessão de dependências no useEffect**: Não omitir dependências do array para "simplificar". Se o linter reportar, corrigir o código.
