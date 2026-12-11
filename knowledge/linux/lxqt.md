# LXQt Desktop Environment (Compositor)

## Objetivo
Entender o LXQt desktop environment (LXDE Qt rewrite) e como ele gerencia wallpapers via Compton compositor.

## Conceitos-chave
- LXQt é um DE leve baseado em Qt, successor do LXDE
- Usa Compton (ou picom) como compositor de janelas
- Wallpaper gerenciado pelo PCManFM-Qt (file manager/desktop manager), não pelo compositor diretamente
- Usa X11 (não Wayland) — LXQt é X11-based
- Configuração de wallpaper via desktop.conf ou GUI do PCManFM-Qt
- Compose wallpaper via XRender/XComposite

## Como funciona
1. LXQt inicia PCManFM-Qt como desktop manager
2. PCManFM-Qt define wallpaper via propriedades X ROOT WINDOW (XSetRootPixmap ou XRender)
3. Compton (compositor) adiciona efeitos como sombras, transparency, fade
4. Wallpaper é renderizado no root window por PCManFM-Qt
5. Cada monitor pode ter wallpaper diferente via configuração desktop.conf
6. Propriedade XRootPMaps ou XSetRoot é o mecanismo X11 para wallpaper

## Ideias reutilizáveis para MakaiCode
- PCManFM-Qt wallpaper management model é útil para entender como DE X11 gerencia wallpapers
- XROOT property (XSetRootPixmap) é o root window wallpaper mechanism em X11
- DE como LXQt que gerencia wallpaper via desktop manager separado é pattern relevante
- LXQt + Compton composição pipeline é relevante se MakaiCode precisar X11 compositor support

## O que NÃO se aplica
- LXQt é X11-only — não usa wl_output ou layer-shell
- Compton/picom é compositor X11 (XComposite) — não é Wayland compositor
- Não tem suporte a GPU-accelerated wallpaper rendering (usa XRender CPU)
