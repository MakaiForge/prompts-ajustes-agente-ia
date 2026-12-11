# Hyprland Compositor

## Objetivo
Entender o compositor Wayland Hyprland e suas features relevantes para wallpaper engines, incluindo suporte a layer shell, comandos runtime e configuração de window rules para wallpapers.

## Conceitos-chave
- Hyprland é compositor Wayland baseado em wlroots
- Suporte completo ao protocolo layer shell (`zwlr_layer_shell_v1`) — essencial para wallpapers
- Dynamic compositing: renderiza sob demanda
- Framework de animações customizáveis
- `hyprctl` CLI para controle em tempo real
- `layerrule` para configurar superfícies de camada (incluindo wallpapers)
- `windowrule` para manipular comportamento de janelas
- Configuração em `~/.config/hypr/hyprland.conf`

## Como funciona
1. Hyprland inicia com sua configuração em `~/.config/hypr/hyprland.conf`
2. Wallpaper surfaces usam `layerrule` para definir comportamento de camada
3. Window rules com float e workspace dédiada mantêm wallpaper isolado
4. `hyprctl getlayers` lista layers ativas
5. `hyprctl monitors` fornece informações de cada monitor
6. `hyprctl dispatch workspace N` permite switchar workspaces

```bash
# Listar layers ativas
hyprctl getlayers
# Informações dos monitores
hyprctl monitors
# Reload configuração
hyprctl reload
```

Exemplo de configuração de wallpaper no `hyprland.conf`:
```
# Regra para superfícies de wallpaper
layerrule = blur,^(.*wallpaper.*)$

# Manter wallpaper abaixo de tudo
windowrule = float,^(.*wallpaper.*)$
windowrule = workspace 5,^(.*wallpaper.*)$
```

## Ideias reutilizáveis para MakaiCode
- Suporte completo a layer shell torna Hyprland o alvo mais straightforward para wallpapers Wayland
- `layerrule` pode ser programaticamente configurado pelo MakaiCode para aplicar blur ou effects
- `hyprctl` pode ser usado pelo MakaiCode para manipular layers em runtime (reload, getlayers)
- Window rules com workspace dedicada isola o wallpaper do fluxo de trabalho do usuário
- Animations framework do Hyprland pode ser usado para transições suaves ao trocar wallpapers
- wlroots base permite extensões customizadas — MakaiCode poderia contribuir com um plugin

## O que NÃO se aplica
- Não se aplica a X11/XOrg (Hyprland é exclusivamente Wayland)
- Não se aplica a KDE Plasma (KWin compositor)
- Não se aplica a GNOME Shell (Mutter compositor)
- Não se aplica a Cinnamon (Muffin compositor)
- Não se aplica a XFCE
- Não se aplica a protocols X11 (XRandR, XShape, _NET_WM etc.)
- Não se aplica a APIs de sistema (systemd, D-Bus) — específico de compositor Wayland
