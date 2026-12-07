# PipeWire

## Objetivo
Entender o PipeWire como servidor de mídia para Linux e sua relevância para wallpaper engines que envolvem áudio, captura de tela ou visualização.

## Conceitos-chave
- PipeWire é servidor de streams de áudio e vídeo e acesso a hardware
- Substitui PulseAudio (áudio) e JACK (áudio profissional)
- Stream-based: processa mídia em streams ao invés de dispositivos estáticos
- WirePlumber — gerenciador de sessão para PipeWire
- `xdg-desktop-portal` — integração com PipeWire para screen capture
- Baixa latência: adequado para visualização de áudio em tempo real
- Suporte nativo a screen recording — essencial para wallpapers de vídeo

## Como funciona
1. PipeWire roda como daemon de sessão (`pipewire`)
2. WirePlumber gerencia topology e nodos de mídia
3. Clientes se conectam via API (pulse-compat para PulseAudio, jack-compat para JACK)
4. Clientes de screen capture usam `xdg-desktop-portal` + PipeWire para capturar tela
5. Nodes de vídeo podem ser roteados entre fontes e destinos

```bash
# Verificar status do PipeWire
pw-cli info
# Listar nodes ativos
pw-link -o
# Status geral
wpctl status
```

## Ideias reutilizáveis para MakaiCode
- Captura de tela via PipeWire + xdg-desktop-portal permite wallpapers com screen recording
- Visualização de áudio (music-reactive wallpapers) pode ler stream de áudio do PipeWire
- Screen capture para wallpapers de vídeo requer permissão do portal — tratar no pipeline de build
- WirePlumber scripts podem automatizar roteamento de dispositivos para wallpapers
- PipeWire fornece API unificada para áudio e vídeo — simplifica integração cross-protocolo

## O que NÃO se aplica
- Não se aplica a renderização de display (Wayland/X11/DRM) — PipeWire é pipeline de mídia
- Não se aplica a gerenciamento de janelas ou compositor
- Não se aplica a protocolos de inter-process communication (D-Bus)
- Não se aplica a configuração de monitores ou modos de display (XRandR, KMS)
- Não se aplica a session management (systemd, logind)
