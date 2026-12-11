# UI Electron — Padrões de Código

## Objetivo
Documentar os padrões de código da interface Electron MakaiCode: React 19, tRPC, Jotai, TanStack Router, composição de componentes, temas, IPC flow. Baseado na UI em `$HOME/Documentos/Makai_wallpaper_engine/`.

## Conceitos-chave
- **Routes (interface/routes/)**: tRPC routers (installed, workshop, displays, playlists, settings, compatibility, wallpaper)
- **Renderer (renderer/)**: React 19 + TanStack Router  + TanStack Query + Jotai atoms
- **Main (main/)**: Electron main process com tRPC server, serviços, tray, auto-update
- **State**: Jotai atoms para estado global (tema, wallpapers, displays), TanStack Query para server state
- **IPC flow**: renderer → `trpc.react.query()` → preload context bridge → main process tRPC router → serviço → resposta
- **Temas**: 4 variações (dark, light, steam, hard-light) definidas em `renderer/styles/themes.ts`
- **Componentes extraídos**: cada aba (Installed, Workshop, Playlists, Settings, Displays) em `interface/{Nome}/`

## Como funciona

### Estrutura de diretórios
```
renderer/                    → React UI
├── App.tsx                  → Root component com ThemeProvider
├── routes/                  → TanStack Router file-based (6 rotas)
│   ├── __root.tsx           → Layout raiz (Sidebar + AppShell)
│   ├── index.tsx            → / → InstalledPage
│   ├── workshop.tsx         → /workshop → WorkshopPage
│   ├── playlists.tsx        → /playlists → PlaylistsPage
│   ├── settings.tsx         → /settings → SettingsPage
│   └── displays.tsx         → /displays → DisplaysPage
├── hooks/                   → Custom hooks (filter, sort, search, wallpaper, playlist)
├── contexts/                → Jotai providers + atoms
├── components/              → Shared UI components
│   ├── layout/              → Sidebar, AppShell, StatusBar
│   ├── wallpaper/           → Card, Grid, Details (shared)
│   ├── ui/                  → Button, Input, Dialog, Tooltip, etc.
│   └── display/             → Monitor layout (shared)
└── styles/                  → Tailwind 4 + temas
    └── themes.ts            → 4 variações de tema
interface/                   → Feature modules (extraídos)
├── Installed/               → WallpaperGrid, GridHeader, Settings
├── Workshop/                → Browse, Search, Details
├── Playlists/               → List, Editor
├── Settings/                → Pages (general, audio, performance, etc.)
└── Displays/                → MonitorLayout, DisplaySettingsList
```

### IPC flow (renderer → main)
```typescript
// renderer/lib/trpc.ts
import { createTRPCReact } from '@trpc/react-query'
import type { AppRouter } from '../interface/routes/_app'
export const trpc = createTRPCReact<AppRouter>()

// renderer/App.tsx
<QueryClientProvider client={queryClient}>
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </trpc.Provider>
</QueryClientProvider>

// main/trpc/router.ts
export const appRouter = router({
  wallpaper: wallpaperRouter,
  workshop: workshopRouter,
  display: displayRouter,
  playlists: playlistsRouter,
  settings: settingsRouter,
  compatibility: compatibilityRouter,
})
export type AppRouter = typeof appRouter
```

### Jotai atoms (state management)
```typescript
// contexts/atoms.ts
export const themeAtom = atom<'dark' | 'light' | 'steam' | 'hard-light'>('dark')
export const wallpaperListAtom = atom<WallpaperWithDetails[]>([])
export const selectedWallpaperAtom = atom<WallpaperWithDetails | null>(null)
export const displayConfigAtom = atom<DisplayConfig[]>([])
export const searchQueryAtom = atom('')
export const filterAtom = atom<FilterState>({ ... })
```

### TanStack Router
```typescript
// routes/__root.tsx
export const Route = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
})

// routes/index.tsx
export const Route = createFileRoute('/')({
  component: () => <InstalledPage />,
})
```

### Temas (Tailwind 4 + CSS variables)
```typescript
// styles/themes.ts
export const themes = {
  dark: {
    '--bg-primary': '#1a1a2e',
    '--bg-secondary': '#16213e',
    '--text-primary': '#e0e0e0',
    '--accent': '#0f3460',
  },
  light: { /* ... */ },
  steam: { /* ... */ },
  'hard-light': { /* ... */ },
}
```

### Componente pattern
```typescript
// Exemplo: wallpaper-grid-header.tsx
function GridHeader() {
  const [search, setSearch] = useAtom(searchQueryAtom)
  const { data: wallpapers } = trpc.wallpaper.list.useQuery()
  return (
    <div className="flex items-center gap-4 p-4">
      <Input value={search} onChange={e => setSearch(e.target.value)} />
      <FilterDropdown />
      <SortDropdown />
    </div>
  )
}
```

## Ideias reutilizáveis para MakaiCode

- **Feature modules extraídos** (`interface/Nome/`): padrão de organização que separa UI de negócio — aplicar a qualquer nova aba
- **tRPC + TanStack Query**: zero boilerplate de IPC, type-safety automático — ideal para qualquer futura comunicação com serviço externo
- **Jotai atoms atômicos**: atoms pequenos e combináveis por composição (derived atoms) — mais previsível que Zustand monolítico
- **Temas via CSS variables**: 4 temas com mesma estrutura de variáveis — fácil adicionar mais
- **AppShell pattern**: layout único no root route com `<Outlet />` para páginas filhas — evita repetir sidebar em cada rota

## O que NÃO se aplica
- **TRPC com child_process.spawn**: tRPC é apenas IPC Electron main↔renderer. Motor C++ usa CLI args, não tRPC.
- **TanStack Router file-based**: padrão moderno mas não se aplica a projetos sem React Router
- **Jotai atoms**: não substitui banco de dados — é estado de UI, não persistência
- **Componentes de UI compartilhados (radix)**: específicos do ecossistema React, não reutilizáveis no motor C++
