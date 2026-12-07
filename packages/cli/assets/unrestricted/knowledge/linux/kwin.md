# KWin (KDE Compositor)

## Objetivo
Entender o compositor KWin do KDE Plasma e suas estratégias para integração de wallpaper engines, incluindo layer shell, Plasma plugins e configuração de window rules.

## Conceitos-chave
- KWin é o compositor para KDE Plasma
- Usa XRender ou OpenGL/Vulkan para composição
- Suporte ao protocolo layer-shell desde Plasma 5.27+
- `plasma-wallpaper` API nativa — wallpapers rodam como plugins do Plasma
- KWin scripts para customização avançada
- KWayland para integração Wayland
- `xdg-desktop-portal` para surfaces de wallpaper em Wayland

## Como funciona
Em X11: usar `_NET_WM_WINDOW_TYPE_DESKTOP` + `_NET_WM_STATE_BELOW` (padrão X11).
Em Wayland: usar protocolo layer-shell ou rodar como plugin Plasma nativo.

O wallpaper engine pode ser registrado como plugin QML do Plasma que usa `Plasma::FrameSvgRenderer` para renderização. Configurações de window rules podem forçar janelas de wallpaper a ficarem abaixo:

```
# ~/.config/kwin.conf ou kwinrulesrc
org.kde.kwin.rules.active: true
org.kde.kwin.desktop: [1, 1]
org.kde.kwin.layer: [1, 6]  # Desktop layer
```

```bash
# Logs do KWin
journalctl -b | grep kwin -i
# Reiniciar compositor (X11)
kwin_x11 --replace
```

## Ideias reutilizáveis para MakaiCode
- Plasma plugin QML é a maneira nativa de integração com KDE — considerar como target premium
- Layer shell (Plasma 5.27+) é abordagem preferida para Wayland no KDE
- Window rules via kwin.conf podem forçar stacking abaixo sem X11 hacks
- `xdg-desktop-portal` integração é necessária para screen capture em Wayland/KDE
- KWin é menos restritivo que Mutter para janelas de desktop — mais fácil de integrar

## O que NÃO se aplica
- Não se aplica a GNOME Shell (Mutter compositor — diferente approach)
- Não se aplica a Cinnamon (Muffin — diferente quirks)
- Não se aplica a Hyprland (wlroots-based compositor Wayland)
- Não se aplica a XFCE (XFwm4 compositor — diferente)
- Não se aplica a X11 puro sem KWin (KWin é específico de KDE)
- Plasma < 5.27 não tem suporte nativo a layer shell — requer X11 fallback
