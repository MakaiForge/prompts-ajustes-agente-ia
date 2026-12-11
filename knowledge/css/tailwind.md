# Tailwind CSS Patterns

## Objetivo
Entender os padrões de Tailwind CSS e CSS geral usados no MakaiUI para manter consistência visual em layouts, temas e animações.

## Conceitos-chave
- Utility-first: classes aplicadas diretamente no JSX
- Responsive design com prefixes `sm:`, `md:`, `lg:`, `xl:`
- Dark mode com `dark:` prefix
- Theme customização via `tailwind.config`
- Component classes com `@apply`
- CSS Grid e Flexbox como sistemas de layout
- CSS custom properties (variables) para theming
- Animations com `@keyframes` e `animation` property
- Transições suaves para hover/focus/active states
- Container queries vs media queries

## Como funciona
1. MakaiUI usa Tailwind 4 com Jotai para tema dark/light
2. Componentes usam classes utilitárias inline no JSX
3. Tema escuro/claro via `dark:` modifier e CSS variables
4. Responsive breakpoints definem layout mobile-first
5. Layout principal usa Flexbox para rows e Grid para complex layouts
6. Theme variables definem cores em `:root` e `:root.dark`
7. Animações usam CSS keyframes para performance (GPU acceleration)
8. Transições de 150-300ms para hover/focus/active states

### Exemplo de componente responsive
```tsx
<div className="flex flex-col md:flex-row lg:grid lg:grid-cols-3 gap-4">
  <Sidebar className="hidden md:flex" />
  <MainContent className="flex-1" />
</div>
```

## Ideias reutilizáveis
- Preferir classes utilitárias sobre `@apply` para componentes simples
- Usar `@apply` apenas para padrões repetitivos (ex: botões primários)
- Design tokens via CSS variables para cores customizadas
- Seguir mobile-first: base styles são mobile, depois `md:`, `lg:` overrides
- Usar CSS Grid para dashboards e grids de conteúdo
- Flexbox para layouts unidimensionais (sidebar, header, row)
- Variáveis CSS para theming — mudar tema muda apenas variáveis
- Keyframes para animações que rodam independente do JS

## O que NÃO se aplica
- Não usar CSS inline `<style>` tags — sempre Tailwind classes
- Não usar Tailwind para animations complexas — usar CSS keyframes em arquivo separado
- Não misturar Tailwind com CSS Modules no mesmo componente (escolher um)
- Não usar inline styles para layout — usar Flexbox/Grid
- Não usar `!important` — resolver especificidade no CSS
- Não animar `width`, `height`, `top`, `left` — usar `transform` e `opacity`