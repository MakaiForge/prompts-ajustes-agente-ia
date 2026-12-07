# xfwm4 Compositor (XFCE)

## Objetivo
Entender o xfwm4 compositor do XFCE Desktop Environment, relevante para wallpaper engines em XFCE-based Linux distributions.

## Conceitos-chave
- xfwm4 é o compositor de janelas do XFCE (baseado em Xfwm4, fork do Enlightenment/Window Maker heritage)
- Suporta composição (para efeitos visuais, sombras, transparency)
- Usa X11 (XComposite, XRender) — not Wayland! XFCE ainda é X11-based
- Gerencia wallpapers por output via configuração do Xfce
- Usa xfconf para armazenar configurações de desktop (incluindo wallpaper)

## Como funciona
1. xfwm4 inicia como compositor de janelas para o XFCE
2. Wallpaper é gerenciado peloxfdesktop (desktop manager do XFCE) — não pelo xfwm4 diretamente
3. xfdesktop define wallpaper via configurações xfconf (propriedade /backdrop/screen0/monitorN/workspace0/last-image)
4. xfwm4 composite a imagem do wallpaper nas janelas usando XRender/Composite
5. Para wallpapers dinâmicos/animate: xfdesktop recarrega a imagem periodically
6. XFCE usa plugins de painel e desktop para gerenciar wallpaper — extensível

## Ideias reutilizáveis para MakaiCode
- xfdesktop wallpaper management é um exemplo de X11 wallpaper com xfconf — relevante para MakaiCode suportar X11-based DEs
- A propriedade /backdrop no xfconf mostra como desktop backends armazenam wallpaper paths
- xfwm4 composite pipeline é relevante para entender como composites renderizam wallpapers em X11
- XFCE é um dos DEs mais usados em Linux — MakaiCode wallpaper precisa funcionar em XFCE

## O que NÃO se aplica
- xfwm4 é X11-only (XFCE não tem modo Wayland nativo) — não usa wl_output ou layer-shell
- Não é relevante para composição Wayland — é X11 XComposite/XRender
- Não inclui Makai-style GPU rendering — usa XRender (CPU-based) para composição de wallpaper
