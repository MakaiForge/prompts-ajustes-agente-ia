# React State Patterns no MakaiUI

## Objetivo

Dominar padrões de gerenciamento de estado no MakaiUI usando Jotai como biblioteca principal de state management.

## Conceitos-chave

- **Atoms**: Unidades básicas de estado no Jotai. Podem ser `atom(valor)` para estado síncrono ou `atom(async get => ...)` para estado assíncrono.
- **atomFamily**: Função que retorna um atom para cada chave. Útil para listas dinâmicas (ex: um atom por wallpaper, por display, por playlist).
- **Selectors**: Derivação de estado computado. Criação de atoms que leem de outros atoms e aplicam transformações (filtragem, ordenação, agregação).
- **Async atoms**: Atoms que realizam operações assíncronas (fetch de dados tRPC) e expõem loading/error/data states.
- **Provider pattern**: Jotai Provider envolve a aplicação para tornar atoms disponíveis a todos os componentes via `useAtom`.
- **Jotai vs Context**: Jotai substitui o Context API para gerenciamento de estado global. Context ainda pode ser usado para valores que NÃO mudam frequentemente (ex: configuração estática).

## Como funciona

1. Atoms são definidos no diretório `contexts/` (ex: `atom.ts`, `wallpaper-atoms.ts`, `workshop-atoms.ts`).
2. Componentes utilizam `useAtom(atom)` do `jotai/react` para ler e escrever em atoms.
3. atoms de dominio são organizados por feature:
   - `wallpaper-atoms.ts` — estado de installed wallpapers, filtros, seleção
   - `workshop-atoms.ts` — estado de workshop items, busca, categorias
   - `playlist-atoms.ts` — estado de playlists, itens da playlist
   - `settings-atoms.ts` — estado de configurações do app
4. Selectors derivam estado computado sem re-criar valores (memoização automática do Jotai).
5. atomFamily para listas dinâmicas evita criar atoms desnecessários (ex: `atomFamily((id: string) => atom(...)`).

## Ideias reutilizáveis

- **Dividir atoms por dominio**: Cada feature (wallpaper, workshop, playlist, settings) tem seus próprios atoms num arquivo separado. Facilita manutenção e evita collisions.
- **Usar atomFamily para listas dinâmicas**: Quando o número de instâncias é dinâmico (ex: N wallpapers), `atomFamily` cria um atom sob demanda por chave, sem duplicar estado.
- **Não abusar de atoms para estado local de UI**: Se o estado é puramente local a um componente e não é compartilhado, `useState` basta. Atoms são para estado que precisa ser acessado por múltiplos componentes.
- **Selectors para derivação**: Computar estado derivado (filtrado, ordenado, agregado) como selectors em vez de recalcular a cada render.

## O que NÃO se aplica

- **Redux patterns**: O MakaiUI não usa Redux. Não criar actions, reducers, ou stores no estilo Redux.
- **MobX**: Não utilizado. Não usar observables ou decorators do MobX.
- **Recoil**: Não utilizado. Não usar atoms do Recoil ou selectors do Recoil.
