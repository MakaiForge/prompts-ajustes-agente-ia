# Niri Compositor

## Objetivo
Entender o Niri compositor Wayland, um compositor moderno em Rust, e como ele gerencia surfaces para wallpapers.

## Conceitos-chave
- Niri é um compositor Wayland escrito em Rust
- Usa wl_compositor, xdg_shell, zwlr_layer_shell para gerenciamento de surfaces
- Renderização via GPU com shaders customizáveis
- Outputs gerenciados individualmente com configuração de wallpaper por output
- Arquitetura moderna com focus em performance e correção

## Como funciona
1. Niri inicia e detecta outputs via wl_output protocol
2. Cada output recebe um wallpaper layer via zwlr_layer_shell_v1 (background layer)
3. Surfaces de aplicativos são renderizadas acima do wallpaper layer
4. Render loop: GPU renderiza wallpaper → composite surfaces → commit output
5. Suporte a multi-monitor com wallpapers diferentes por output

## Ideias reutilizáveis para MakaiCode
- Niri é em Rust — o mesmo idioma do MakaiCode renderer, facilita integração
- Wallpaper por output em Niri é relevante para MakaiCode multi-monitor wallpapers
- GPU render pipeline do Niri (shaders customizáveis) é similar ao pipeline MakaiCode renderer
- Niri é um compositor moderno recente — mostra que wallpapereiros precisam funcionar com compositores novos

## O que NÃO se aplica
- Niri é compositor recente e menos documentado que Weston ou Sway
- Não tem tantas features de DE quanto compositores mais maduros
- Não usa X11 — é puramente Wayland
