# CSS Layout Patterns

## Objetivo
Padrões de layout CSS aplicáveis ao MakaiUI — grids, flexbox, responsive design.

## Conceitos-chave
- Flexbox para layouts unidimensionais (sidebar, header, toolbar)
- CSS Grid para layouts bidimensionais (dashboard, config panels)
- Responsive design com media queries
- Container queries para components independentes de viewport
- Gap, padding, margin consistentes com tokens de spacing

## Como funciona
1. Header usa Flexbox: `flex items-center justify-between`
2. Main content usa Grid: `grid grid-cols-[sidebar-width_1fr]`
3. Settings page usa Grid para form layouts: `grid grid-cols-2 gap-4`
4. Mobile-first: base styles são mobile, depois `md:`, `lg:` breakpoints
5. Spacing tokens: `gap-2`, `gap-4`, `gap-6` para consistência

### Exemplo de layout dashboard
```tsx
<div className="grid grid-cols-[240px_1fr] min-h-screen">
  <Sidebar className="hidden lg:flex" />
  <main className="flex-1 overflow-auto">
    <Content />
  </main>
</div>
```

## Ideias reutilizáveis
- Flexbox = 1 direção (row ou column)
- Grid = 2 dimensões (rows + columns)
- Sempre usar `min-h-screen` para layouts de tela cheia
- Container queries são melhor que media queries para componentes isolados

## O que NÃO se aplica
- Não usar float para layout — Flexbox/Grid são os padrões atuais
- Não usar `position: absolute` para layout geral — usar Flex/Grid
- Não usar `!important` para overrides de Tailwind — refatorar para usar mais especificidade
