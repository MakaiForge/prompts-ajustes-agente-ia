# Wayland

## Objetivo
Entender o protocolo Wayland e sua arquitetura como substituto do X11, com foco no papel do compositor, protocols relevantes para janelas de fundo e layer shell.

## Conceitos-chave
- O compositor é dono do display; clientes renderizam diretamente em buffers
- O compositor compõe e apresenta os buffers na tela
- Não existe conceito de root window como no X11
- Segurança por design: clientes não podem espiar outros clientes
- Protocolos principais: `wl_compositor`, `wl_surface`, `wl_output`, `wl_seat`, `wl_shm`
- Layer shell (`zwlr_layer_shell_v1`): superfícies que ficam abaixo/acima de janelas (wallpapers, panels, docks)
- 4 camadas do layer shell: `BACKGROUND`, `BOTTOM`, `TOP`, `OVERLAY`
- `xdg_surface` / `xdg_toplevel` para gerenciamento de janelas
- Bibliotecas-chave: libwayland-client, libwayland-server, wlroots, wayland-protocols

## Como funciona
1. O compositor inicia e cria um display Wayland
2. Clientes se conectam ao socket Wayland (`$WAYLAND_DISPLAY`)
3. Clientes criam `wl_surface` + `wl_compositor` para renderizar
4. O compositor faz composição e apresenta o frame na tela
5. Para wallpapers, usa-se `zwlr_layer_shell_v1` com camada `BACKGROUND` ou `BOTTOM`
6. Input passa pelo `wl_seat` e é roteado pelo compositor

```bash
# Verificar se é Wayland
echo $XDG_SESSION_TYPE
# Ver display Wayland
echo $WAYLAND_DISPLAY
# Listar clientes conectados
weston-info
# Debug de protocolo
WAYLAND_DEBUG=1 <application>
```

## Ideias reutilizáveis para MakaiCode
- Usar layer shell para exibir wallpapers como superfícies de fundo no Wayland
- Camada `BACKGROUND` é o lugar canônico para wallpapers desktop
- `wl_shm` com shared memory buffers pode ser usado para screenshots e capturas de tela
- `WAYLAND_DEBUG=1` é útil para debug de comunicação durante desenvolvimento
- wlroots simplifica a criação de composidores customizados — potencial para compositor dedicado do MakaiCode
- Protocolo `zwlr_layer_shell_v1` é essencial para qualquer wallpaper engine em Wayland

## O que NÃO se aplica
- Não se aplica ao X11/XOrg (protocolo completamente differente)
- Não se aplica a ambientes sem compositor (tty puro, sessões X11 puras)
- Não se aplica a protocolos de áudio (PipeWire, PulseAudio)
- Protocolos legacy como `wl_shell_surface` (obsoleto em favor de `xdg_surface`)
- Não se aplica a renderização GPU direta sem compositor (sem DRM/KMS)
