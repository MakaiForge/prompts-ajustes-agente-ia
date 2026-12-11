## Objetivo

Fornecer um servidor de áudio e vídeo de baixa latência no Linux, substituindo PulseAudio para áudio e X11 screencast para vídeo, com suporte a negotiation de formats, buffer management, e session integration.

## Conceitos-chave

- **Audio graph**: PipeWire gerencia um grafo de nodes (sources, sinks, filters, converters) que conectam aplicações ao hardware audio. Cada node tem formato, sample rate, channels configurable.
- **Negotiation**: PipeWire negocia o melhor formato de áudio entre producer (app) e consumer (hardware), evitando resampling desnecessário.
- **Low latency**: Projetado para áudio profissional (JACK-compatible) e streaming, com latências de ~10ms ou menos.
- **Video support**: Além de áudio, PipeWire gerencia fluxos de vídeo (screen capture, camera) via SPA (Simple Plugin API).
- **Session management**: PipeWire integra com desktop environments via `pipewire-session-manager` (tomato/pw-session) que gerencia políticas de permissão e device routing.
- **JACK replacement**: PipeWire substitui JACK para áudio profissional no Linux, oferecendo compatibilidade JACK via `pipewire-jack`.
- **PulseAudio replacement**: PipeWire oferece compatibilidade com PulseAudio via `pipewire-pulse`, permitindo que apps PulseAudio funcionem sem modificação.

## Como funciona

1. PipeWire daemon inicia e detecta hardware audio/video (via ALSA, V4L2, etc.).
2. Cria nodes de source/sink para cada dispositivo detectado.
3. Aplicações se conectam ao PipeWire como clients (via libpipewire).
4. Clientes registram seus formatos e constraints (sample rate, channels, etc.).
5. PipeWire negocia o formato comum e cria links (links) entre producer e sink nodes.
6. Data flui pelo graph: app → converter → link → hardware sink.
7. Para vídeo: screen capture usa PipeWire SPA source node; compositor (KWin, Mutter) lê frames via PipeWire.

## Ideias reutilizáveis para MakaiCode

- **Audio graph for wallpaper audio**: Se wallpapers do MakaiCode tiverem efeitos sonoros ou música sincronizada, PipeWire oferece o modelo de grafo de áudio para conectar o wallpaper ao output de áudio do usuário.
- **SPA (Simple Plugin API)**: O sistema de plugins SPA do PipeWire é um padrão para extensões de mídia — MakaiCode poderia criar plugins SPA para integração com o sistema de áudio/vídeo do desktop.
- **Negotiation pattern**: PipeWire negocia formato entre producer/consumer sem o produtor saber qual hardware existe. MakaiCode pode usar padrão similar quando o motor de renderização precisa de formatos de framebuffer específicos.
- **Low-latency rendering**: Para wallpapers interativos (mouse-tracking, audio-reactive), o modelo de baixa latência do PipeWire é diretamente aplicável ao pipeline de renderização do MakaiCode.
- **Session integration**: PipeWire se integra com DEs para gerenciar permissões (ex: qual app pode capturar áudio/vídeo). MakaiCode poderia usar modelo similar para gerenciar permissões de wallpapers (acesso a monitor, input devices).

## O que NÃO se aplica ao nosso runtime

- Audio playback engine: MakaiCode não toca áudio para wallpapers — o motor Rust/wgpu foca em renderização gráfica.
- Video conferencing: PipeWire é usado por apps de videochamada (Jitsi, Zoom) — MakaiCode não lida com streaming de vídeo do usuário.
- JACK professional audio: PipeWire substitui JACK, mas MakaiCode não precisa de áudio profissional — é um ambiente de renderização visual.
- Screen capture daemon: PipeWire provê screen capture, mas MakaiCode não precisa capturar a tela — ele renderiza o conteúdo do wallpaper.