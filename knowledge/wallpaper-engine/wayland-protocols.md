# Wayland Protocols para Wallpaper Engine

## Objetivo
Entender os protocolos Wayland essenciais para criar uma wallpaper engine que funcione corretamente em ambientes Wayland, especialmente o posicionamento de surface na camada de fundo.

## Conceitos-chave
- `zwlr_layer_shell_v1` — protocolo para colocar surfaces em camadas específicas (background, bottom, top, overlay)
- `xdg_shell` / `xdg_surface` / `xdg_toplevel` — gerenciamento de surface do lado do cliente no Wayland
- `wl_output` — enumeração de monitores e definição de modos de exibição
- `wl_seat` — gerenciamento de dispositivos de entrada (pointer, keyboard)
- `xdg_decoration` — decorações de janela do lado do cliente (opcional para wallpapers)
- `get_layer_surface` — requisição para criar uma surface em camada
- `ack_configure` — confirmação de evento de configuração via serial
- Caminhos de descoberta de protocolos XML em `/usr/share/wayland-protocols/`

## Como funciona
1. O wallpaper é colocado na camada `BACKGROUND` usando `zwlr_layer_shell_v1` com anchor `FULLSCREEN` e zona exclusiva `-1` (sem reserva para painéis).
2. Para múltiplos monitores, cria-se uma surface separada por monitor ou uma surface span que cobre todos os monitores.
3. O fluxo de configuração no Wayland é orientado a eventos: o cliente cria a surface, recebe um evento `configure`, define tamanho/anchor, commita, e deve responder a mudanças de configuração (novo monitor, resize) com um novo `configure` + `ack_configure`.
4. Protocolos XML ficam em `/usr/share/wayland-protocols/` (estáveis) e `/usr/share/wayland-protocols/unstable/` (instáveis).

## Ideias reutilizáveis para MakaiCode
- Usar `layer_shell` como protocolo primário de integração desktop no Wayland (analogia com `_NET_WM_WINDOW_TYPE_DESKTOP` no X11).
- Implementar detecção de monitor via `wl_output` registry para suporte multi-monitor nativo no MakaiCode.
- O estado `ack_configure` como padrão: toda mudança de configuração exige confirmação explícita — padrão rastreável para o pipeline de renderização do MakaiCode.

## O que NÃO se aplica
- Não se aplica ao X11, onde se usa `_NET_WM_WINDOW_TYPE_DESKTOP` e XRandR em vez de protocolos Wayland.
- Não se aplica a APIs de janela de aplicativos comuns (GTK, Qt) que usam `xdg_toplevel` sem camada especial.
- Protocolos de screen recording e screen cast não são relevantes para wallpapers estáticos (aplicam-se apenas a wallpapers de vídeo).