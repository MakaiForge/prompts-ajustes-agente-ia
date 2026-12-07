# Module Patterns in TypeScript/JavaScript

## Objetivo
Entender o sistema de módulos do Node.js, essencial para o build do MakaiUI e scripts de build.

## Conceitos-chave
- ESM (`import/export`) como padrão — Node.js nativo desde v14+
- CommonJS (`require/module.exports`) — legado, evitar em novos códigos
- `package.json` com `"type": "module"` para ativar ESM por default
- Paths aliases (`@/` no Vite config, `paths` no tsconfig)
- Re-exports com `export *` — útil em barrel files
- Barrel files para agrupar exports de um diretório

## Como funciona
1. Vite resolve `@/` via `resolve.alias` no `vite.config.mts`
2. TypeScript resolve o mesmo alias no `tsconfig.json` com `paths`
3. Barrel files (`index.ts`) re-exportam de módulos internos limpando a import path

### Exemplo de barrel file
```ts
// components/wallpaper/index.ts
export { WallpaperGrid } from './wallpaper-grid'
export { GridHeader } from './wallpaper-grid-header'
```

## Ideias reutilizáveis
- Sempre usar ESM (import/export) — evita conflitos ESM/CJS
- Barrel files são úteis para limpar import paths longos
- `@/` alias deve ser configurado tanto em Vite quanto em tsconfig para consistência

## O que NÃO se aplica
- Não usar CommonJS (`require`) em projetos ESM — causa erro de tipo dinâmico
- Não confundir path aliases de Vite com path aliases de bundler (precisam configurar em ambos)
