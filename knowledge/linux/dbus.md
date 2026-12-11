# D-Bus

## Objetivo
Entender o D-Bus como sistema de comunicação inter-processos no Linux e suas interfaces essenciais para uma wallpaper engine (idle detection, power management, screen portals).

## Conceitos-chave
- D-Bus é o sistema de message bus para IPC no Linux
- System bus: serviços de sistema (login, power, screensaver)
- Session bus: serviços de sessão do usuário
- Interfaces key para Wallpaper Engine:
  - `org.freedesktop.ScreenSaver` — detectar idle, prevenir screensaver
  - `org.freedesktop.PowerManagement` — inibir sleep durante video wallpaper
  - `org.freedesktop.portal` — xdg-desktop-portal para screen recording e permissions
  - `org.Cinnamon` — integração específica com Cinnamon DE
- Signal-based: muitas interfaces usam signals para notificar mudanças (idle state, suspend, etc.)

## Como funciona
1. Conectar ao bus apropriado (system ou session)
2. Registrar proxy para a interface desejada
3. Monitorar signals para eventos de sistema (idle, suspend, resume)
4. Chamar methods para ação (inibir power, prevenir screensaver)
5. Lidar com respostas e erros do bus

```bash
# Listar serviços D-Bus
busctl list
# Monitorar mensagens
dbus-monitor
# Chamar método (ex: verificar se screensaver ativo)
dbus-send --system --dest=org.freedesktop.ScreenSaver \
  /org/freedesktop/ScreenSaver \
  org.freedesktop.ScreenSaver.GetActive
```

```bash
# Configurar serviço MakaiCode via systemd user
systemctl --user enable makaicode
systemctl --user start makaicode
systemctl --user status makaicode
journalctl --user -u makaicode
```

## Ideias reutilizáveis para MakaiCode
- `org.freedesktop.ScreenSaver` é essencial para pausar video wallpapers quando usuário está idle
- `org.freedesktop.PowerManagement.Inhibit` impede sleep durante wallpapers de vídeo longos
- xdg-desktop-portal é necessário para screen capture em Wayland — tratar como dependência de runtime
- Monitorar `PrepareForSleep` signal para pausar/retomar wallpapers automaticamente
- Signal-based approach é mais eficiente que polling (ex: verificar idle state a cada N segundos)

## O que NÃO se aplica
- Não se aplica a protocolos de display (Wayland, X11) — D-Bus é IPC, não display
- Não se aplica a configuração de hardware GPU (DRM/KMS)
- Não se aplica a composição de janelas (KWin, Mutter, Hyprland)
- Não se aplica a gerenciamento de pacotes ou sistema de arquivos
- Não se aplica a rendering ou shader pipelines
