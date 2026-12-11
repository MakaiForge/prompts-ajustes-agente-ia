# systemd

## Objetivo
Entender como gerenciar o processo da wallpaper engine como um serviço systemd user, incluindo ciclo de vida de sessão, suspend/resume e logging.

## Conceitos-chave
- systemd user services: processos de nível de usuário (não requer root)
- Unit files em `~/.config/systemd/user/`
- `graphical-session.target` — dependência para serviços que precisam de display
- `Restart=on-failure` — reinício automático em caso de crash
- `loginctl` — gerenciamento de sessões de login
- Suspend/resume events — pausar/retomar wallpapers de vídeo
- `journalctl --user` — logs user-level

## Como funciona
1. Criar unit file em `~/.config/systemd/user/makaicode.service`
2. Definir `After=graphical-session.target` para garantir que o display está pronto
3. Configurar `Restart=on-failure` com `RestartSec=5` para recuperação automática
4. Habilitar com `systemctl --user enable makaicode`
5. Monitorar suspend/resume via `systemctl monitor` ou signals de logind
6. Verificar status com `systemctl --user status makaicode`

```ini
[Unit]
Description=MakaiCode Wallpaper Engine
After=graphical-session.target

[Service]
ExecStart=$HOME/Desktop/estudo/opencode --daemon
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
```

```bash
systemctl --user enable makaicode
systemctl --user start makaicode
systemctl --user status makaicode
journalctl --user -u makaicode
```

## Ideias reutilizáveis para MakaiCode
- User service é o padrão para wallpaper engines — não requer root e sobrevive a reboot de sessão
- `After=graphical-session.target` garante que o ambiente gráfico está disponível antes de iniciar
- `Restart=on-failure` é essencial para wallpapers que não devem parar silenciosamente
- Monitorar `PrepareForSleep` via logind para pausar/retomar wallpapers de vídeo
- `journalctl --user -u makaicode` é o primeiro lugar para debugging de runtime
- WantedBy=default.target garante ativação automática ao login do usuário

## O que NÃO se aplica
- Não se aplica a system-level services (não são relevantes para wallpaper engine user app)
- Não se aplica a configuração de GPU ou drivers (DRM/KMS, firmware)
- Não se aplica a protocolos de display (Wayland, X11)
- Não se aplica a pacotes ou dependências de build do MakaiCode
- Não se aplica a configuração de rede ou firewall
