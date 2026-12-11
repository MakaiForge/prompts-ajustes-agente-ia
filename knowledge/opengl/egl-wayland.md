## Objetivo
Documentar o driver Wayland+EGL do motor MakaiCode (`Drivers/WaylandOpenGLDriver.cpp`), usado quando o compositor é Wayland em vez de X11.

## Conceitos-chave
- **EGL + Wayland**: `EGL_EXT_platform_wayland` extensão para criar display EGL a partir de `wl_display`
- **wlr-layer-shell**: protocolo Wayland para camadas como background (abaixo de tudo)
- **OpenGL 3.3 Core via EGL**: mesmo profile que GLFW, mas via `eglCreateContext` em vez de `glfwCreateWindow`
- **glewExperimental = GL_TRUE**: necessário para que GLEW funcione com contexto EGL (sem GLX)
- **EGL_KHR_create_context**: extensão obrigatória para criar contexto com versão/profile específicos
- **wl_output + xdg-output**: detecção de monitores, nomes, posições lógicas
- **wl_seat + wl_pointer**: input tracking (mouse) via Wayland

## Como funciona
1. `wl_display_connect(nullptr)` — conecta ao socket Wayland do compositor
2. `wl_display_get_registry()` + listener `handleGlobal()` — bind interfaces: compositor, shm, output, layer_shell, seat, xdg_output_manager
3. `initEGL()`:
   - Verifica extensões: `EGL_EXT_platform_base`, `EGL_EXT_platform_wayland`
   - `eglGetPlatformDisplayEXT(EGL_PLATFORM_WAYLAND_EXT, display)`
   - `eglInitialize()` → `eglChooseConfig()` → `eglBindAPI(EGL_OPENGL_API)` → `eglCreateContext()`
   - Profile: OpenGL 3.3 Core (mesmo que GLFW)
4. `setupOutputLayerSurfaces()`:
   - Para cada monitor: `WaylandOutputViewport::setupLS()` → `zwlr_layer_shell_v1_get_layer_surface()` com `ZWLR_LAYER_SHELL_V1_LAYER_BACKGROUND`
   - Cria `wl_egl_window` e `eglCreatePlatformWindowSurfaceEXT`
5. `initGLEW()`: `glewExperimental = GL_TRUE; glewInit()` — erro `GLEW_ERROR_NO_GLX_DISPLAY` é ignorado
6. Frame loop: `wl_display_dispatch()` (bloqueante) → `getApp().update(viewport)` em cada viewport
7. Destrutor: `eglMakeCurrent(EGL_NO_DISPLAY, ...)` → `eglDestroyContext()` → `eglTerminate()` → `eglReleaseThread()` → `wl_display_disconnect()`

### Código relevante
- `WaylandOpenGLDriver.cpp:140-224` — `initEGL()` pipeline completo
- `WaylandOpenGLDriver.cpp:277-304` — `initWaylandRegistry()` com bind de interfaces
- `WaylandOpenGLDriver.cpp:306-357` — `setupOutputLayerSurfaces()`
- `WaylandOpenGLDriver.cpp:359-370` — `initGLEW()`
- `WaylandOpenGLDriver.cpp:103-138` — `handleGlobal()` callbacks wayland
- `WaylandOpenGLDriver.cpp:226-233` — `finishEGL()` cleanup

## Ideias reutilizáveis para MakaiCode
- **glewExperimental**: necessário sempre que não há GLX (EGL, software rendering)
- **Verificação EGL_EXT_platform_wayland**: fail early com mensagem clara ("not supported by EGL!")
- **layer-shell BACKGROUND**: abaixo de tudo, ideal para wallpaper
- **xdg-output**: fornece posições lógicas de monitores em landscape multi-monitor
- **wl_egl_window**: link entre a superfície wayland e o render EGL
- **wl_display_dispatch bloqueante**: simplifica o loop, mas requer que algo esteja sendo desenhado (TODO no código para versão não-bloqueante)
- **wl_cursor**: Wayland não permite `glfwSetCursor`, então cursor via `wl_pointer_set_cursor`

## O que NÃO se aplica
- **`GLFW_SAMPLES = 4`**: MSAA via GLFW hint não tem equivalente EGL; precisa de `eglChooseConfig` com `EGL_SAMPLES`
- **ResizeWindow**: no Wayland o compositor define o tamanho, então os métodos `resizeWindow` são no-ops
- **X11 atoms**: todo o `setupX11DesktopWindow()` e `restackX11Window()` não existem no Wayland — layer-shell cuida disso
- **glfwGetTime**: substituído por `std::chrono::high_resolution_clock` para timing
- **Frame throttling**: Wayland faz throttling natural via vsync, mas o motor também aplica `usleep` manual
