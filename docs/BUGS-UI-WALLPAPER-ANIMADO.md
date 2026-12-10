# Foto animada desligava a transparência da interface

Data: 2026-12-09
Arquivos corrigidos:
- `packages/app/src/shell/wallpaper.tsx`
- `packages/app/src/shell/wallpaper-animation-active.test.ts` (teste de regressão, novo)

## Sintoma

Ao aplicar uma foto animada (gif/apng/webp animado), todo o efeito de transparência
desaparecia: as superfícies (painel de sessão, composer, menus, botões) ficavam opacas sobre a
imagem, mesmo com os sliders de opacidade em valores transparentes.

## Causa

O remapeamento de transparência do `wallpaper.css` é condicionado ao atributo
`data-makai-wallpaper-active` no `<html>` (`html[data-makai-wallpaper-active] .bg-v2-background-bg-*`).
Esse atributo é posto por `applyActive()` em `wallpaper.tsx`, mas dois caminhos deixavam de chamá-lo
quando a foto era animada:

1. `applyDom()`: o ramo de foto animada retornava antes de `applyActive()` (que só existia no ramo
   de foto estática). Com foto animada a imagem vai para o `<canvas>`, não para o CSS, mas o atributo
   precisa continuar setado porque as superfícies acima do canvas seguem os sliders.
2. `nextWallpaper()` (rotação de pasta / Ctrl+Alt+W): chamava `applyDom()` mas nunca `applyActive()`.
   Ao rotacionar de uma foto estática para uma animada, o atributo não era reafirmado.

Resultado: com foto animada o atributo ficava ausente, os seletores de `wallpaper.css` não casavam
e as superfícies mantinham o fundo opaco do tema.

## Correção

- `applyDom()`: no ramo animado, chama `applyActive()` antes de retornar.
- `nextWallpaper()`: chama `applyActive()` depois de `applyDom(url)`.

Nenhuma mudança no CSS: os seletores já estavam corretos (cada seletor do grupo casa o descendente
para os dois atributos). O problema era o atributo não existir no caso animado.

## Verificação

- Teste de regressão `wallpaper-animation-active.test.ts`: simula `nextWallpaper` devolvendo um GIF
  e exige `wallpaper()` definido e `document.documentElement.dataset.makaiWallpaperActive` definido.
  Antes da correção: 1 fail (`Received: undefined`). Depois: 3 pass / 0 fail (junto do
  `wallpaper-player.test.ts`).
- `bunx tsc --noEmit -p packages/app/tsconfig.json`: sem erros em `shell/wallpaper`.

## Verificação em e2e

O e2e da aba Aparência passa (`bunx playwright test e2e/regression/settings.spec.ts -g "appearance tab exposes"`,
1 passed), confirmando que os sliders de opacidade (mensagem, pensamento, navegação, indicador) renderizam.

O diálogo de primeira execução só abre quando falta `localStorage["makai.welcome.v1"]`
(`shell/shell.tsx`); o harness e2e semeia storage com `seed()` (`e2e/utils/app.ts`), então dá para
pular com `seed: { storage: { "makai.welcome.v1": "1" } }` se algum teste precisar.

Limite: o e2e acima não monta uma foto animada de verdade (o canvas/worker de animação depende de
`ImageDecoder`/WebCodecs do navegador real). A regressão do atributo `data-makai-wallpaper-active`
é coberta pelo teste unitário `wallpaper-animation-active.test.ts` (falhava antes, passa agora).
