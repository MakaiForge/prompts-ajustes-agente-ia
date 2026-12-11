# Sway Compositor

## Objetivo
Entender o compositor Wayland Sway (window manager tiling, replacement do i3) e como ele gerencia surfaces para wallpapers.

## Conceitos-chave
- Sway é um compositor Wayland compatível com i3
- Usa wl_output para gerenciar monitors (outputs)
- Suporta layer-shell (zwlr_layer_shell_v1) for overlay surfaces
- Configuração via JSON (~/.config/sway/config)
- Gerencia window layout tiling e floating
- Não tem suporte nativo a wallpaper dedicado — requer ferramentas externas (swaybg, waybar, etc.)

## Como funciona
1. Sway inicia e detecta outputs via wl_output protocol
2. Cada output recebe uma surface root para conteúdo da tela
3. Para wallpaper: usa swaybg (set wallpaper image em cada output) ou ferramentas externas
4. Swaybg aplica imagem via renderização direta no buffer do output
5. Layer-shell surfaces (overlays) ficam acima ou abaixo do conteúdo do workspace
6. Comandos key: `swaymsg output <name> bg <path> fill|fit|stretch|center|tile|solid`

### Exemplo de setar wallpaper no Sway
```bash
swaymsg output eDP-1 bg /home/user/wallpapers/wallpaper.jpg fill
```

## Ideias reutilizáveis para MakaiCode
- Sway bg command pattern: similar ao nosso MakaiCode renderer — aplica imagem diretamente no buffer do output
- Sway usa wl_output para detecção de monitors — mesmo protocolo que MakaiCode usa para XRandR + wl_output
- Layer-shell suporte em Sway significa MakaiCode pode usar layer-shell para wallpapers como overlay
- JSON config do sway é similar ao nosso MakaiCode scene.json para configuração
- Swaybg é essencialmente o mesmo conceito que o nosso renderer — tomar screenshot de buffer e aplicar

## O que NÃO se aplica
- Sway não é uma DE completa — é só um WM tiling
- Não tem suporte nativo a wallpaper engine complexa (só imagens estáticas via swaybg)
- Wayland protocols de Sway são similares ao Hyprland — não precisa reinventar
- Não usar X11-only features (sway é Wayland-only)
