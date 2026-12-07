# wlroots Compositor Library

## Objetivo
Entender a wlroots library, a base de código para compositores Wayland modernos, e como ela gerencia surfaces para wallpapers.

## Conceitos-chave
- wlroots é uma library C para criar compositores Wayland reutilizáveis
- Hyprland, Sway, e muitos outros são construídos sobre wlroots
- Gerencia: outputs (monitores), surfaces, rendering, input devices
- Usa DRM/KMS para outputs e Vulkan/OpenGL para rendering
- Suporta layer-shell via wlr_layer_shell_v1
- Modular por design — cada compositor escolhe quais módulos usar

## Como funciona
1. wlroots cria um backend que detecta hardware (DRM/KMS, Wayland, X11)
2. Cada output (monitor) é registrado via wlr_output
3. Surfaces são gerenciadas pelo compositor cliente via protocolos Wayland
4. layer-shell surfaces são criadas por clients que usam zwlr_layer_shell_v1
5. O compositor decide o z-ordering: backdrop (wallpaper) → surfaces abaixo → surfaces acima
6. Render loop: wlr_renderer → paint surfaces → wlr_output.commit

### Layer-shell em wlroots
- Layer: background (por trás de tudo), bottom, top, overlay (acima de tudo)
- Cada layer é renderizado na ordem correta pelo compositor
- Wallpaper ideal: layer "background" — permanece visível atrás de todas as janelas

## Ideias reutilizáveis para MakaiCode
- wlroots é a lib mais relevante para MakaiCode — o renderer precisa entender como wlroots compõe surfaces
- O concept de layer "background" na wlroots é exatamente onde MakaiCode wallpaper deve renderizar
- DRM/KMS output management em wlroots é o pattern que MakaiCode usa para detecção de outputs
- Todo compositor construído sobre wlroots compartilha o mesmo renderer base — uma mudança propaga para todos
- A API wlr_layer_surface_v1 é como MakaiCode deve criar surfaces de wallpaper em compositores wlroots-based

## O que NÃO se aplica
- wlroots não é um compositor em si — é uma library para construir compositores
- MakaiCode não linka wlroots diretamente — mas entende o protocolo que wlroots implementa
- Não confundir wlroots com um DE (é uma library, não uma desktop environment)
