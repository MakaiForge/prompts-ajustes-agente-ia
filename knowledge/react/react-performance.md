# React Performance Patterns no MakaiUI

## Objetivo

Aplicar padrões de performance para React no MakaiUI, garantindo UI responsiva mesmo com listas grandes de wallpapers e efeitos de renderização complexos.

## Conceitos-chave

- **React.memo para memoização de componentes**: Impede re-renders desnecessários quando props não mudam. Útil para componentes de lista (wallpaper cards, thumbnails).
- **useMemo e useCallback**: Memoizam valores computados e funções entre renders. Evitam recriação de objetos/arrays/funções que causam re-renders em filhos.
- **Virtualization para listas grandes**: Uso de `react-window` ou similar para renderizar apenas itens visíveis na viewport. Essencial para grids de wallpapers com centenas de itens.
- **Lazy loading de rotas**: Rotas carregadas sob demanda pelo TanStack Router com `Route.lazy()`. Reduz bundle size inicial.
- **Defer em carregamento de dados**: Priorizar dados críticos da UI e carregar dados secundários em background.
- **Suspense boundaries**: Delimitar boundaries de suspense para mostrar loading states granulares enquanto dados ou componentes preguiçosos carregam.

## Como funciona

1. **VirtualizedWallpaperGrid** usa `react-window` para renderizar apenas os wallpapers visíveis na viewport, mesmo que o total seja milhares de itens.
2. **Rotas lazy-loaded**: Cada rota no TanStack Router é definida com `Route.lazy(() => import('./route'))`, carregando o módulo sob demanda.
3. **React.memo** aplicado seletivamente em componentes de lista (wallpaper cards) quando profiling indica re-renders desnecessários devido a props que mudam sem alterar conteúdo.
4. **useMemo** usado para computar listas filtradas/ordenadas, evitando recálculo a cada render.
5. **useCallback** usado para callbacks passados como props a componentes memoizados, evitando quebras de memoização.
6. **Suspense** boundaries em rotas para mostrar skeleton loaders enquanto o componente da rota carrega.

## Ideias reutilizáveis

- **Sempre profile antes de otimizar**: Usar React DevTools Profiler para identificar re-renders problemáticos antes de aplicar `React.memo` ou `useMemo`. Otimização prematura prejudica legibilidade.
- **Memoizar componentes que renderizam listas grandes**: `React.memo` em cards de wallpaper que são renderizados dezenas de vezes em um grid.
- **Usar Suspense para loading states**: Boundaries de suspense para mostrar feedback visual enquanto dados carregam ou componentes lazy-load.
- **React.memo só quando profiling mostra re-renders desnecessários**: Não memoizar por padrão. Só adicionar quando o Profiler revelar que um componente re-renderiza sem mudança de props.
- **Debounce em filtros de busca**: Para inputs de filtro/sort/search, aplicar debounce antes de atualizar estado/atoms, evitando re-renders excessivos a cada digitação.

## O que NÃO se aplica

- **Premature optimization sem profiling**: Não adicionar `React.memo`, `useMemo` ou `useCallback` sem evidência de problema de performance. Profiling primeiro.
- **Usar useCallback para cada callback**: O overhead de `useCallback` (memória + complexidade) pode ser maior que o benefício para callbacks simples que não são passados para componentes memoizados.
- **Virtualização para listas pequenas**: Não virtualizar listas com poucos itens (ex: seletor de display com 1-2 monitores). A complexidade adicional não traz benefício.
