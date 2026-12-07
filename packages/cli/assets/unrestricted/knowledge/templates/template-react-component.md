# Template: Novo Componente React

## Estrutura

```tsx
interface NomeProps {
  /** Descrição breve da prop */
  prop1: string
  prop2?: number
}

export function Nome({ prop1, prop2 = 42 }: NomeProps) {
  return (
    <div>
      {prop1} - {prop2}
    </div>
  )
}
```

## Convenções MakaiCode UI
- Componente de página: `interface/Nome/page.tsx`
- Componente compartilhado: `components/nome.tsx`
- Estado global: Jotai atom
- Estado local: `useState`
- Props com interface explícita (nunca `any`)
- Tailwind para estilo (nunca CSS modules)
- Teste: Vitest + Testing Library (quando houver)

## Checklist
- [ ] Props tipadas com interface
- [ ] Nome exportado (não default export)
- [ ] Teste unitário (se for componente compartilhado)
- [ ] Stories (se for componente de UI)

## Ideias reutilizáveis para MakaiCode
Para criar novo componente, copie este template e substitua `Nome` pelo nome real.

## O que NÃO se aplica
- Componentes de rota (TanStack Router) — use o pattern existente em `routes/`
- Páginas completas — usam composição de componentes, não são componentes individuais
