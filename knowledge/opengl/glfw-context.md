## Objetivo
Documentar a criação de contexto OpenGL via GLFW no motor C++ do MakaiCode Wallpaper Engine (`Drivers/GLFWOpenGLDriver.cpp`), incluindo window hints, atom X11 para desktop, e a depuração via KHR_debug.

## Conceitos-chave
- **Contexto OpenGL 3.3 Core Profile**: versão mínima que cobre todos os wallpapers do WE (GLSL 330)
- **GLEW**: carregador de extensões OpenGL; precisa de contexto ativo antes de `glewInit()`
- **GLFW**: abstração de janela/input multi-plataforma; `glfwCreateWindow()` mesmo sem janela visível
- **X11 atoms**: `_NET_WM_WINDOW_TYPE_DESKTOP`, `_NET_WM_STATE_BELOW`, `_NET_WM_STATE_STICKY` para wallpaper
- **ShapeInput vazio**: `XShapeCombineMask` com None — torna a janela transparente a eventos de mouse
- **Restack periódico**: `XLowerWindow` a cada 2s porque alguns WMs (Cinnamon, GNOME) sobrem wallpaper

## Como funciona
1. `glfwSetErrorCallback(CustomGLFWErrorHandler)` — redireciona erros GLFW pro log
2. `glfwWindowHint` configura perfil 3.3 core, 4x MSAA, debug context em `!NDEBUG`
3. `glfwCreateWindow(640, 480, ...)` — tamanho arbitrário porque `GLFW_VISIBLE = GLFW_FALSE`
4. `setupX11DesktopWindow()` — aplica atoms X11 ANTES de `glfwShowWindow` pra WM ler na primeira vez
5. `glfwMakeContextCurrent()` — ativa o contexto, necessário pro `glewInit()`
6. `glewInit()` — carrega extensões; tratado com `GLenum result + glewGetErrorString()`
7. Frame loop em `dispatchEventQueue()`:
   - `glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT)`
   - `glfwGetTime()` pra cálculos de delta e FPS capping
   - `glReadPixels`/`glReadnPixels` (4.5) pro image buffer de captura
   - `glGetError()` pós-read
   - `glfwSwapBuffers()` + `glfwPollEvents()`
   - usleep pra manter FPS alvo

### Código relevante
- `GLFWOpenGLDriver.cpp:25-71` — criação de contexto
- `GLFWOpenGLDriver.cpp:107-142` — X11 desktop atoms + ShapeInput
- `GLFWOpenGLDriver.cpp:144-153` — restack a cada 2s
- `GLFWOpenGLDriver.cpp:171-231` — frame loop principal

## Ideias reutilizáveis para MakaiCode
- **Debug context com `glObjectLabel`**: `CFBO.cpp:23`, `TextureCache.cpp:28` nomeiam objetos GL pra facilitar debugging com RenderDoc
- **Restack periódico**: necessário em Cinnamon/GNOME — usar timer de 2s com `XLowerWindow`
- **glReadPixels com fallback 4.5**: `GLEW_VERSION_4_5` check evita crash em drivers antigos
- **Custom GLFW error handler**: logging via `sLog.error` em vez de stderr padrão
- **InputHint = False**: via `XSetWMHints` faz a janela ignorar foco de teclado

## O que NÃO se aplica
- **EGL**: GLFW usa GLX/X11 no Linux; Wayland tem driver separado (`WaylandOpenGLDriver`)
- **Resize de janela**: `EXPLICIT_WINDOW` + `GLFW_RESIZABLE=GLFW_FALSE` só pra teste; produção usa X11Output que não cria janela visível
- **Multisample (GLFW_SAMPLES=4)**: pode ser removido em GPUs fracas
