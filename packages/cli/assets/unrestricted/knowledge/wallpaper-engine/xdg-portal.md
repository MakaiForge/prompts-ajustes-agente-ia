# XDG Desktop Portal

## Objetivo
Documentar o XDG Desktop Portal como interface padronizada para aplicativos sandboxed acessarem recursos do sistema, com foco em screen recording para wallpapers de vídeo.

## Conceitos-chave
- **XDG Desktop Portal**: interface D-Bus que permite aplicativos sandboxed acessarem funcionalidades do sistema sem permissões diretas
- **Funcionalidades suportadas**: screen recording (para wallpapers de vídeo), file picking, screenshot capture, print, OpenURI/saveFile
- **Protocolo**: baseado em D-Bus — aplicativo chama o portal, portal exibe diálogo ao usuário, resultado retorna via D-Bus
- **ScreenCast portal**: fluxo completo para captura de tela — app solicita, portal mostra diálogo de permissão, retorna pipewire stream node
- **Implementações de portal**: `xdg-desktop-portal-gtk` (GNOME), `xdg-desktop-portal-kde` (KDE), `xdg-desktop-portal` (serviço D-Bus comum)
- **Detecção de disponibilidade**: verificar se o portal está rodando com `busctl list | grep org.freedesktop.portal`

## Como funciona
1. Aplicativo chama `org.freedesktop.portal.ScreenCast` via D-Bus.
2. Portal exibe diálogo solicitando permissão do usuário.
3. Usuário concede permissão.
4. Portal retorna pipewire node representando o stream de captura.
5. Aplicativo lê frames do stream pipewire.

### Fluxo para Video Wallpapers
```
App → xdg-desktop-portal → ScreenCast
  Solicitar fonte (tela/janela)
  Portal → Diálogo de usuário → Permissão concedida
  Portal → Stream → App recebe pipewiresrc
```

### Verificação de Disponibilidade
``` bash
busctl list | grep org.freedesktop.portal
```

## Ideias reutilizáveis para MakaiCode
- Abstração de portal como módulo opcional no MakaiCode: se `xdg-desktop-portal` disponível, pedir permissão de screen recording para wallpapers de vídeo; se não disponível, fallback para acesso direto.
- Pipewire node como fonte de frames de vídeo: integrar com o pipeline de vídeo do MakaiCode para ler frames do stream pipewire sem depender de APIs específicas de DE.

## O que NÃO se aplica
- Não se aplica a wallpapers estáticos de imagem que não precisam de screen recording ou acesso a arquivos.
- Não se aplica a aplicativos que rodam sem sandbox (Flatpak sem portal, aplicações nativas com acesso direto ao filesystem).
- Não se aplica a funcionalidades de portal não relacionadas a wallpapers (file picking, print, etc.) — são features complementares não essenciais para a engine de renderização.