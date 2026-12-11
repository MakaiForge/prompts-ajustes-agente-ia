# Awesome Wayland (awesomeWM para Wayland)

## Objetivo
Entender o Awesome WM em modo Wayland, um tiling window manager poderoso, e como ele gerencia surfaces para wallpapers.

## Conceitos-chave
- Awesome é um tiling WM que agora suporta Wayland (além de X11)
- Usa wl_compositor, xdg_shell, zwlr_layer_shell para surfaces no modo Wayland
- Configuração via arquivo Lua (~/.config/awesome/rc.lua)
- Muito customizável — layouts, tags, widgets, temas
- Gerencia outputs (monitores) com wallpaper por output

## Como funciona
1. Awesome inicia no modo Wayland (awesomewayland ou wlroots backend)
2. Detecta outputs via wl_output announcements
3. Cada output pode ter wallpaper configurado via API Lua ou comando externo
4. layer-shell surfaces para overlays (incluindo wallpaper) são gerenciadas pelo compositor wlroots
5. A API Lua do Awesome permite criar widgets customizados que interagem com wallpaper
6. Wallpapers em Awesome são geralmente gerenciados por ferramentas externas (swaybg, nitrogen) pois Awesome foca no WM, não no wallpaper

## Ideias reutilizáveis para MakaiCode
- Awesome Wayland usa wlroots como backend compositor — wlroots knowledge é aplicável
- Configuração Lua do Awesome é poderosa para customização de wallpaper como widget
- Multi-output management (wallpaper por monitor) é nativo no Awesome
- A API de widgets do Awesome pode ser usada para criar overlays de wallpaper customizados

## O que NÃO se aplica
- Awesome é um WM, não uma DE — não gerencia desktop wallpaper nativamente
- Não substitui o compositor — o compositor (wlroots) gerencia o compositing
- O modo Wayland do Awesome é novo e menos testado que o modo X11
