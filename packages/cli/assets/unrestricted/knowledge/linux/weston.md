# Weston Compositor

## Objetivo
Entender o Weston compositor, o compositor de referência Wayland do projeto, relevante para renderização de wallpapers em ambientes Wayland nativos.

## Conceitos-chave
- Weston é o compositor de referência oficial do Wayland
- Implementa todos os protocolos Wayland essenciais
- Suporta layer-shell protocol (zwlr_layer_shell_v1) para overlays de superfície
- Gerencia outputs (monitores) via wl_output protocol
- Frame callbacks para sincronização de renderização
- Shell surface para janelas de desktop (tiling, maximization)

## Como funciona
1. Weston inicia uma instância por display (wayland socket)
2. Detecta outputs automaticamente via wl_output announcements
3. Cada output tem uma surface root para o conteúdo de tela
4. Protocolos suportados: wl_compositor, wl_output, wl_surface, wl_shell, xdg_shell, zwlr_layer_shell, wp_viewporter
5. Para wallpapers: usa layer-shell para criar surfaces de fundo abaixo de todas as janelas (layer 0) ou acima (overlay layers)
6. Render loop: frame callbacks → paint → commit → page flip

### Render loop no Weston
- Surface é criada via wl_compositor
- Output é definido via wl_output
- Layer shell surface é criada com namespace e layer
- Cada frame: compositor calcula danças -> painter -> output->swap_buffers

## Ideias reutilizáveis para MakaiCode
- Weston é o compositor de referência — seu comportamento é o benchmark para compositors Wayland
- layer-shell protocol implementado no Weston é o padrão que MakaiCode deve seguir
- wl_output management no Weston é a referência para nossa detecção de multi-monitor
- Frame callback pattern do Weston é o modelo para a renderização do MakaiCode renderer
- Weston usa DRM/KMS diretamente — relevante para renderização direta de texturas

## O que NÃO se aplica
- Weston não é destinado a uso em produção como DE — é compositor de referência
- Não é adequado para jogos ou performance máxima (muitos compositores são mais otimizados)
- Não tem suporte a plugins como KDE KWin — é tudo no core, sem extensões
