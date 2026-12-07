# Desktop Integration (EWMH + ShapeInput + X11)

## Objetivo
Documentar os mecanismos de integração do motor C++ do MakaiCode Wallpaper Engine com ambientes desktop Linux: atoms EWMH, ShapeInput vazio para click-through, periodic restack, e detecção de fullscreen para pausa automática.

## Conceitos-chave
- `_NET_WM_WINDOW_TYPE_DESKTOP` → informa ao WM que a janela é wallpaper do desktop
- `_NET_WM_STATE_BELOW` + `_NET_WM_STATE_STICKY` → mantém janela atrás das demais em todos os workspaces
- ShapeInput vazio (XShape) → click-through (eventos de mouse passam para janelas abaixo)
- Periodic restack a cada 2s → mantém wallpaper atrás (especialmente Cinnamon/Muffin)
- XRandR/XCB monitor detection → posições e dimensões dos monitores
- X11 QueryPointer → rastreamento de mouse para efeitos interativos nos scenes
- FullScreenDetector → pausa wallpapers quando um app entra em fullscreen
- Mutex para evitar race conditions no restack periódico (Cinnamon)
- Wayland (opcional): wlr-layer-shell via `WAYLAND_LAYER` config

## Como funciona
O código de integração desktop está em `Render/Drivers/GLFWOpenGLDriver.cpp`, método `setupX11DesktopWindow()`.

### Setup de janela desktop (GLFWOpenGLDriver)
1. Cria janela GLFW com contexto OpenGL 4.x
2. Obtém o `Window` X11 via `glfwGetX11Window()`
3. Define atoms EWMH via `XChangeProperty()`:
   - `_NET_WM_WINDOW_TYPE` = `_NET_WM_WINDOW_TYPE_DESKTOP`
   - `_NET_WM_STATE` = `_NET_WM_STATE_BELOW` | `_NET_WM_STATE_STICKY`
4. Aplica ShapeInput vazio: `XShapeCombineRectangles()` com 0 retângulos
5. Mapeia a janela: `XMapWindow()`
6. Periodic restack via timer chamando `XRaiseWindow()` + `XLowerWindow()` a cada 2s

### FullScreenDetector
| Implementação | Detecção |
|---|---|
| `X11FullScreenDetector` | Monitora `_NET_ACTIVE_WINDOW` + `_NET_WM_STATE_FULLSCREEN` |
| `WaylandFullScreenDetector` | Monitora toplevels fullscreen via wlr-layer-shell |
| `FullScreenDetector` (base) | Interface comum com callback de pausa |

### Configurações relevantes (ApplicationContext)
```cpp
settings.render.pauseOnFullscreen = true;
settings.render.pauseOnFullscreenOnlyWhenActive = false; // Wayland: só fullscreen ativo
settings.render.fullscreenPauseIgnoreAppIds = { "firefox" }; // ignorar certos apps
settings.render.wayland.layer = WAYLAND_LAYER_BACKGROUND; // qual layer wlr-shell
settings.audio.automute = true; // muta áudio se outro app está tocando
settings.mouse.enabled = true; // tracking de mouse para parallax/interação
```

### Suporte por Desktop Environment
| DE | Setup | Método Especial |
|---|---|---|
| XFCE | `_NET_WM_WINDOW_TYPE_DESKTOP` + ShapeInput | Nenhum |
| Cinnamon | Mesmo + periodic restack 2s | Mutex no restack |
| KDE | `_NET_WM_WINDOW_TYPE_DESKTOP` | Nenhum específico |
| GNOME/Mutter | Mesmo + dicas Mutter | Nenhum |
| MATE | Mesmo que XFCE | Quirks do compositor |
| Hyprland/Wayland | wlr-layer-shell `BACKGROUND` | `WAYLAND_LAYER` config |

## Ideias reutilizáveis para MakaiCode
- O padrão de detectar o DE e aplicar configurações específicas permite suportar novos ambientes sem modificar o código central.
- ShapeInput vazio via XShape é o mecanismo mais confiável para click-through em X11.
- Periodic restack defensivo (2s) resolve problemas com compositores que não respeitam `_NET_WM_STATE_BELOW`.
- O FullScreenDetector com suporte a ignore list evita pausar para falsos fullscreen (ex.: Firefox em tela cheia).
- O padrão de drivers (X11/Wayland) desacopla a lógica de integração desktop do renderizador.

## O que NÃO se aplica
- Não se aplica a Windows (DWM não usa EWMH/ShapeInput).
- Não se aplica a macOS (sem suporte a X11 desktop atoms).
- Não se aplica ao código de renderização OpenGL em si — apenas à integração com o gerenciador de janelas.
- Não se aplica a projetos que não são wallpapers ou janelas de fundo.
