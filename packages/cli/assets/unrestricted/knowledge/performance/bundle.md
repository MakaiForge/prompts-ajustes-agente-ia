# Performance Patterns

## Objetivo
Padrões de otimização de bundle, lazy loading e caching para MakaiUI e ferramentas auxiliares.

## Conceitos-chave
- Code splitting por rota ou feature
- Lazy loading de componentes pesados
- Virtualization para listas grandes (>100 itens)
- Memoização com React.memo, useMemo, useCallback
- Bundle analysis com source-map-explorer ou rollup-plugin-visualizer
- Caching de dados com stale-while-revalidate
- Tree shaking para eliminar código morto

## Como funciona
1. TanStack Router faz lazy loading de rotas automaticamente
2. VirtualizedWallpaperGrid usa React Window para virtualization
3. tRPC queries usam TanStack Query caching por padrão
4. Build de produção ativa tree shaking automático (Vite/Turbopack)

## Ideias reutilizáveis
- Sempre analisar bundle antes de otimizar (não otimizar cegamente)
- UseMemo/useCallback só quando profiling mostra problemas de re-render
- Virtualização obrigatória para lists com >50 itens
- Lazy loading de rotas é padrão — não precisa configurar manualmente

## O que NÃO se aplica
- Não adicionar React.memo em cada componente sem evidence de re-renders
- Não usar bundle splitting prematuro — aumenta complexidade sem ganho real
- Não carregar tudo eager — lazy loading é o padrão para rotas pesadas
