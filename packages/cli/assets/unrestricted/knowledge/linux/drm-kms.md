# DRM/KMS (Direct Rendering Manager / Kernel Mode Setting)

## Objetivo
Entender o subsistema DRM/KMS do kernel Linux e como ele se relaciona com renderização direta para wallpaper engines, incluindo scanout direto e gerenciamento de buffers.

## Conceitos-chave
- DRM device file: `/dev/dri/cardN` — ponto de acesso ao GPU no kernel
- CRTC (Cathode Ray Tube Controller) — engine de scanout por saída de display
- Connector — saída física de display (HDMI, DP, eDP, VGA)
- Encoder — converte sinal DRM para formato específico do connector
- Plane — camada para composição (primary, overlay, cursor)
- Framebuffer — buffer escaneado na tela pelo CRTC
- DRM PRIME — compartilhamento de buffers entre GPUs/processos
- GBM (Generic Buffer Management) — alocação de buffers para DRM
- Atomic modesetting — configuração atômica de modos de display

## Como funciona
1. Acessar o dispositivo DRM via `/dev/dri/cardN`
2. Enumerar connectors (saídas de display) disponíveis
3. Obter/modos de display (resolução, refresh rate)
4. Alocar framebuffers via GBM para renderização
5. Configurar CRTC para escanear o framebuffer na tela
6. Para wallpaper engines: renderizar direto no CRTC, bypassando o compositor
7. Usar DRM PRIME para compartilhar buffers entre processos/GPUs

```bash
# Listar dispositivos DRM
ls /dev/dri/
# Mostrar status dos connectors
sudo cat /sys/class/drm/card*/status
# Ver modos de display
cat /sys/class/drm/card*/modes
# Usar modetest para inspeção
modetest
```

Ferramentas como `swww` e `mpvpaper` usam DRM/KMS para direct scanout, evitando overhead do compositor — ideal para wallpapers com vídeo.

## Ideias reutilizáveis para MakaiCode
- Direct scanout via DRM/KMS elimina overhead do compositor para wallpapers de vídeo
- DRM PRIME permite compartilurar buffers GPU entre o renderizador MakaiCode e o compositor Wayland/X11
- GBM fornece a interface de alocação de buffers compatível com DRM — essencial para integração renderer <-> display
- Atomic modesetting pode ser usado para mudar resoluções de forma atômica ao switchar wallpapers
- Plane scheduling permite sobrepor camadas (wallpaper + cursor + overlays) sem flicker
- O pipeline MakaiCode pode usar `/dev/dri/cardN` para renderização direta quando não houver compositor ativo

## O que NÃO se aplica
- Não se aplica a apenas renderização em memória sem output para display
- Não se aplica a protocolos de compositor (Wayland, X11) — DRM é camada mais baixa
- Não se aplica a APIs de usuário como X11 APIs (XRender, XShm) — DRM é kernel-level
- Não se aplica a áudio/pipewire — DRM é para gráficos/display apenas
- Non-DRM GPUs (antigos sem driver DRM) não são suportados
