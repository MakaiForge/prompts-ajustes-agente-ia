# Gamescope Compositor

## Objetivo
Entender o Gamescope, o compositor Wayland/X11 da Valve para jogos, e como ele gerencia surfaces e outputs — relevante para wallpaper engines em ambientes SteamOS/gaming.

## Conceitos-chave
- Gamescope é um compositor Wayland/X11 otimizado para jogos criado pela Valve
- Suporta layer-shell (zwlr_layer_shell_v1) para overlays (HUD, wallpaper, etc.)
- Usa DRM/KMS diretamente para mode-setting e scanout
- Suporta múltiplos outputs com refresh rate individual
- Game Mode integrado para ajustes de performance
- Suporte a Steam Input para controles

## Como funciona
1. Gamescope inicia como compositor Wayland ou X11 (nested)
2. Detecta outputs via DRM (direct scanout) — o que permite bypass do compositor para fullscreen games
3. Para wallpapers: layer-shell surfaces ficam abaixo do game (layer 0) — wallpaper persistente mesmo durante gameplay
4. Direct scanout: o jogo renderiza diretamente no framebuffer DRM quando não há overlays
5. Suporte a VSync, FSR, e ajustes de latência via comandos do Gamescope
6. Integração com Steam: detecta jogos e aplica automaticamente configurações otimizadas

### Command line example
```bash
gamescope -W 1920 -H 1080 -f -S gamescope -o eDP-1 -- steam +launch_game
```

## Ideias reutilizáveis para MakaiCode
- Direct scanout DRM/KMS do Gamescope é o mesmo pattern que nosso MakaiCode renderer usa
- layer-shell com surfaces abaixo do jogo = wallpaper persistente durante gameplay — exatamente o que MakaiCode precisa
- Múltiplos outputs com refresh rate individual é relevante para multi-monitor wallpapers
- DRM/KMS mode-setting é a API de baixo nível que MakaiCode precisa entender
- Gamescope é essencialmente o que a Valve usa para wallpapers em SteamOS — prova de conceito real

## O que NÃO se aplica
- Gamescope não é para uso geral como DE compositor — é otimizado para jogos
- Não usa XDG-shell para janelas de sistema (focused em fullscreen gaming)
- Não tem suporte completo a workflows de compositors normais (tiling, floating windows)
