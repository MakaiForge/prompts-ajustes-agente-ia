# River Compositor

## Objetivo
Entender o River compositor Wayland (dynamic tiling), e como ele gerencia surfaces — relevante para integração de wallpaper em compositores de tiling modernos.

## Conceitos-chave
- River é um compositor Wayland de tiling dinâmico
- Usa wl_compositor, xdg_shell, zwlr_layer_shell para gerenciamento de surfaces
- Controlado via IPC (socket de comando) em vez de config arquivo
- Outputs gerenciados individualmente com suporte a wallpaper layer
- Renderização via GPU (OpenGL)

## Como funciona
1. River inicia e detecta outputs via wl_output announcements
2. Cada output pode ter wallpaper no layer "background" via zwlr_layer_shell_v1
3. Janelas são organizadas em layout de tiling dinâmico (mudado via IPC commands)
4. Surfaces de wallpaper ficam abaixo de todas as janelas no z-order
5. Render loop: wallpaper buffer → composite com surfaces → commit output

## Ideias reutilizáveis para MakaiCode
- River IPC control é modelo para MakaiCode controlar configuração de wallpaper via IPC
- Layer-shell background em River mostra o z-order correto para wallpapers
- Multi-output wallpaper em River é relevante para MakaiCode multi-monitor support
- Dynamic tiling compositor como River mostra que wallpapers precisam de z-order consistente

## O que NÃO se aplica
- River é focusado em tiling — features de floating/aerial são limitadas
- Não é uma DE completa — é compositor de tiling apenas
- IPC interface do River é específica para River — não é universal
