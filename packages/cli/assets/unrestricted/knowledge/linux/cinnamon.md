# Cinnamon Desktop Environment

## Objetivo
Entender o ambiente desktop Cinnamon (Linux Mint) e seu compositor Muffin, com foco no comportamento de stacking de janelas de fundo e na necessidade de re-raise periódico para wallpapers.

## Conceitos-chave
- Cinnamon usa Muffin compositor (fork de Mutter, baseado em Clutter)
- Muffin não mantém automaticamente wallpapers abaixo de outras janelas
- É necessário chamar `XLowerWindow` periodicamente (~2s) como workaround
- Suporte a EWMH (Extended Window Manager Hints)
- `_NET_WM_WINDOW_TYPE_DESKTOP` + `_NET_WM_STATE_BELOW` + `XShape` — strategy completa
- Layer shell via extensão do Cinnamon
- Mais tolerante com stacking de janelas que o Mutter (GNOME)

## Como funciona
1. Marcar janela com `_NET_WM_WINDOW_TYPE_DESKTOP`
2. Definir `_NET_WM_STATE_BELOW` para manter abaixo
3. Usar `XShape` para input passthrough (click-through)
4. Chamar `XLowerWindow` a cada 2 segundos — workaround para Muffin
5. Verificar tipo de janela com `xprop -id <wid> _NET_WM_WINDOW_TYPE`
6. Configuração Cinnamon: `cinnamon-settings` para ajustes do desktop

| Cinnamon | XFCE |
|---|---|
| Muffin (Clutter-based) | Xfwm4 |
| Periodic re-raise necessário | Periodic re-raise necessário |
| Layer shell via extensão | Suporte básico EWHM |
| Animações mais polidas | Compositor mais simples |

## Ideias reutilizáveis para MakaiCode
- Periodic re-raise a cada 2s é necessário em Cinnamon — implementar timer no pipeline
- Muffin é baseado em Mutter — muitos padrões de GNOME se aplicam mas com quirks
- Layer shell extension pode ser usado se disponível — preferir sobre X11 hacks
- Cinnamon é DE comum em distros Linux Mint — bom target para testes
- A strategy de `XLowerWindow` periódico pode ser generalizada para qualquer DE que não mantenha stacking

## O que NÃO se aplica
- Não se aplica a KDE Plasma (compositor KWin — diferente quirks e APIs)
- Não se aplica a GNOME Shell (Mutter nativo, diferente comportamento de layer shell)
- Não se aplica a Hyprland (compositor Wayland, layer shell nativo)
- Não se aplica a XFCE (diferente compositor, diferentes quirks)
- Não se aplica a ambientes com layer shell nativo (Wayland) — Cinnamon é X11/XWayland
