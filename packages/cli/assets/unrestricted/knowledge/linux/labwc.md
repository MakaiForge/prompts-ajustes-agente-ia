# Labwc Compositor

## Objetivo
Entender o Labwc compositor Wayland (baseado em Openbox), e como ele gerencia surfaces para wallpapers em ambientes de desktop leves.

## Conceitos-chave
- Labwc é um compositor Wayland baseado em Openbox (stacking WM)
- Usa wl_compositor, xdg_shell, zwlr_layer_shell para surfaces
- Suporta layer-shell para overlays e wallpapers
- Renderização via OpenGL
- Configuração via arquivo XML (rc.xml)
- Leve e minimalista — adequado para hardware limitado

## Como funciona
1. Labwc inicia e detecta outputs via wl_output protocol
2. Cada output recebe surfaces do layer shell no z-order correto
3. Surfaces de wallpaper ficam no layer "background" (abaixo de todas as janelas)
4. Janelas são gerenciadas com stacking (Openbox-style) — não tiling dinâmico
5. Labwc renderiza wallpaper buffer primeiro, depois compõe janelas por cima
6. Configure o wallpaper via comando externo ou rc.xml

## Ideias reutilizáveis para MakaiCode
- Labwc usa zwlr_layer_shell_v1 — same protocol que MakaiCode usa para surface de wallpaper
- Layer "background" em Labwc é onde MakaiCode deve renderizar o wallpaper
- Stacking WM como Labwc mostra z-ordering importante para wallpapers
- Renderização OpenGL do Labwc é similar ao pipeline de rendering do MakaiCode
- Configuração XML do Labwc é um pattern de configuração relevante

## O que NÃO se aplica
- Labwc é apenas um compositor — não é uma DE completa
- Não tem features avançadas de DE (taskbar automática, system tray integrado, etc.)
- Não suporta X11 — é puramente Wayland
