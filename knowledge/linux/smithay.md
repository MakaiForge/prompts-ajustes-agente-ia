# Smithay Compositor Library

## Objetivo
Entender a Smithay library (Rust-based compositor library for Wayland) e como ela gerencia surfaces — relevante para MakaiCode renderer em Rust.

## Conceitos-chave
- Smithay é uma library Rust para criar compositores Wayland reutilizáveis
- Similar à wlroots (C) mas em Rust — memory safety garantida pelo tipo system
- Usada como base para Niri e outros compositores modernos
- Implementa protocolos Wayland essenciais: wl_compositor, xdg_shell, zwlr_layer_shell
- Gerencia outputs (monitores), surfaces, inputs (keyboard/mouse/touch)
- Pipeline de renderização: frame callbacks → surface update → render → commit

## Como funciona
1. Smithay cria instância do Wayland compositor (socket creation)
2. Detecta outputs via wl_output protocol announcements
3. Cada surface é rastreada (shallow/surface tree)
4. layer-shell surfaces (wallpaper) criadas com zwlr_layer_shell_v1_get_surface
5. Render loop: winit (ou similar) event loop → draw surfaces → frame callback → commit
6. Gerencia z-order: background (wallpaper) → bottom → top → overlay

### Render workflow em Smithay
```rust
// Cada frame do compositor
for output in outputs {
    render_wallpaper_layer(output, &background_texture);
    for surface in sorted_surfaces(output) {
        render_surface(surface);
    }
    output.commit();
}
```

## Ideias reutilizáveis para MakaiCode
- Smithay é em Rust — MakaiCode também é Rust! Integração direta possível
- layer-shell protocol implementation em Smithay é o que MakaiCode precisa entender para criar surfaces de wallpaper
- Output management em Smithay é o mesmo pattern que MakaiCode usa para multi-monitor
- The surface tree (shallow + surface) data structure é relevante para MakaiCode renderer
- Smithay's frame callback -> render -> commit loop é o pattern MakaiCode renderer deve seguir
- Rust type safety de Smithay é modelo para MakaiCode renderer safety

## O que NÃO se aplica
- Smithay não é um compositor pronto — é uma library para criar compositores
- MakaiCode não linka Smithay diretamente — mas entende o protocolo que Smithay implementa
- Smithay é relativamente novo (projetos começaram 2019) — menos documentado que wlroots
