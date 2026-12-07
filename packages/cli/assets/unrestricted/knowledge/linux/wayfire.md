# Wayfire Compositor

## Objetivo
Entender o Wayfire compositor, um compositor Wayland leve e plugin-based, relevante para integração de wallpaper em ambientes baseados em Wayland.

## Conceitos-chave
- Wayfire é um compositor Wayland leve e extensível via plugins
- Usa wl_compositor, xdg_shell, zwlr_layer_shell para gerenciamento de surfaces
- Arquitetura de plugins permite carregar funcionalidades dinamicamente
- Suporta outputs múltiplos com configuração individual
- Renderização via OpenGL/Vulkan

## Como funciona
1. Wayfire inicia e detecta outputs via wl_output announcements
2. Carrega plugins de sua pasta de configuração (/usr/share/wayfire/ ou ~/.config/wayfire/)
3. Cada surface é gerenciada com z-ordering baseado em focus e layer
4. layer-shell surfaces (wallpapers) ficam no layer correto via zwlr_layer_shell_v1
5. Outputs são gerenciados individualmente — cada um pode ter wallpaper diferente

## Ideias reutilizáveis para MakaiCode
- Wayfire é plugin-based — MakaiCode pode ser um plugin de compositor Wayland
- Layer-shell protocol é o padrão para wallpapers em Wayfire e outros compositores
- Multi-output management em Wayfire é o mesmo problema que MakaiCode resolve
- OpenGL/Vulkan render pipeline de Wayfire é similar ao pipeline do MakaiCode renderer

## O que NÃO se aplica
- Wayfire não é uma DE completa — é só um compositor
- Não tem integração nativa com DE features (taskbar, system tray, etc.)
- Plugins do Wayfire são específicos para o compositor, não são universais
