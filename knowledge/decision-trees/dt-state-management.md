# Árvore de Decisão: Gerenciamento de Estado (UI)

## Objetivo
Escolher a ferramenta certa pra cada tipo de estado no React/Electron. Usar Context para tudo é a receita pra re-render indesejado.

## Critérios

```
O estado é local a um componente?
├── Sim → `useState` / `useReducer`
│   Ex: input de formulário, toggle, hover state
└── Não → O estado é compartilhado entre componentes irmãos?
    ├── Sim → Quantos componentes consomem?
    │   ├── 2-3 → `useState` + props (lifting state up)
    │   └── 4+ → Jotai atom (leve, sem provider)
    └── Não → O estado persiste entre sessões?
        ├── Sim → `electron-store` + Jotai atomWithStorage
        │   Ex: configurações, playlists, últimos wallpapers
        └── Não → O estado é global e muda com frequência?
            ├── Sim → Jotai atom (sem provider, sem re-render em massa)
            └── Não (raro) → React Context (apenas para temas, locale)
```

## Comparação

| Abordagem | Prós | Contras |
|---|---|---|
| `useState` | Simples, local, sem lib extra | Prop drilling se subir muito |
| Jotai | Atômico, sem provider, tree-shakeable | Curva de aprendizado (atom pattern) |
| Context | Nativo do React, sem dep | Re-render TODO o sub-tree |
| Zustand | Store única, fora do React | Provider necessário, boilerplate |
| electron-store | Persistente, criptografável | Síncrono (só usar em main process) |

## Anti-padrão
- Context para estado que muda rápido (mouse position, timer) → re-render 60fps
- Jotai sem atomFamily para lista de itens (cria um atom por item)
- `useState` em estado global → prop drilling de 5 níveis

## Ideias reutilizáveis para MakaiCode
- MakaiCode UI já usa Jotai — manter. DisplaysPopup state → Jotai atom
- Config persistente → Jotai `atomWithStorage` + `electron-store`
- Tema → Context (muda raramente)

## O que NÃO se aplica
- Server state (dados de API) não é gerenciamento de estado local — use TanStack Query
- Estado de formulário complexo → React Hook Form, não useState manual
