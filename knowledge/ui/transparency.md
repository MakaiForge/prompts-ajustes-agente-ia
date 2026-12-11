# Transparência

## TUI (terminal)
- Transparência real depende do terminal (ANSI/default background). Não há blur real no ANSI.
- `packages/tui/src/mini/theme.ts` usa `transparent` para base/superfícies e rgba translúcido para panes/blocos.
- Tema `system` usa cores do terminal quando disponíveis.
- Evitar flicker/redraw desnecessário.

## Electron
- `packages/desktop/src/main/windows/appearance.ts`: quando opacidade da janela < 100 (`storedWindowOpacity()`), cria janela `transparent:true` com `backgroundColor: #00000000`.
- `packages/desktop/src/main/windows/defaults.ts`: lê opacidade/background/zoom.
- O conteúdo (CSS) precisa suportar fundo translúcido; `makai-theme.css` aplica glass na home/painéis.
- Limites: Wayland pode não compor transparência de janela; usar fallback.

## Overlays
- Dialogs/popovers/toasts devem ter fundo translúcido controlado (glass), não bloco opaco inesperado.
