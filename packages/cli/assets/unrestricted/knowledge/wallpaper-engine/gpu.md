# GPU Rendering para Wallpaper Engine

## Objetivo
Documentar as APIs de GPU relevantes para uma wallpaper engine, com foco em OpenGL 3.3+ core profile via GLEW + GLFW e as estratégias de gerenciamento de contexto e drivers.

## Conceitos-chave
- **OpenGL 3.3+ Core Profile**: API padrão usada pelo motor — suporte amplo em GPUs desktop Linux/Windows
- **GLEW**: carregador de extensões OpenGL — inicializado após criação do contexto GLFW
- **GLFW**: criação de janela e contexto OpenGL — usado nos drivers X11 e Wayland, também no driver de teste
- **VideoDriver**: classe abstrata que define a interface de driver de vídeo — implementada por `GLFWOpenGLDriver` (X11) e `WaylandOpenGLDriver` (Wayland)
- **GLFWOpenGLDriver**: driver principal para X11 — cria janela GLFW com contexto OpenGL 3.3 core, integra `GLFWMouseInput`, gerencia `FullScreenDetector`, faz restack X11 periódico
- **WaylandOpenGLDriver**: driver para Wayland — usa `wl_surface`, `xdg_surface`, `layer_shell` para wallpaper positioning
- **Output**: abstração de saída de vídeo — `Output` contém `OutputViewport`s, cada viewport representa um monitor
- **GLFWWindowOutput**: implementação concreta que gerencia janela GLFW e seus viewports
- **Debug context**: `GLFW_OPENGL_DEBUG_CONTEXT` habilitado — permite usar `glObjectLabel` para nomear shaders/programs em debug

## Como funciona
1. Criar contexto OpenGL via GLFW: `glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3)`, `glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3)`, `GLFW_OPENGL_CORE_PROFILE`.
2. Inicializar GLEW: `glewInit()` — carrega todas as extensões OpenGL disponíveis.
3. Obter capacidades: `glGetString(GL_VERSION)` para versão, `GLEW_VERSION_4_5` para checar extensões específicas.
4. Criar shaders: compilar GLSL 330 via `glCreateShader`/`glCompileShader`, linkar via `glCreateProgram`/`glLinkProgram`.
5. Gerenciar texturas: `glTexImage2D` com formato nativo, `glGenerateMipmap` para downscaling.
6. Renderizar: `glBindFramebuffer` para FBOs intermediários, `glDrawArrays` para geometria, `glfwSwapBuffers` para apresentar.

### Drivers de Vídeo
| Driver | Plataforma | Janela | Mouse Input | Restack |
|---|---|---|---|---|
| `GLFWOpenGLDriver` | X11 | GLFW | `GLFWMouseInput` | `restackX11Window()` periódico |
| `WaylandOpenGLDriver` | Wayland | layer_shell | `CWaylandMouseInput` | Não precisa |
| `TestingOpenGLDriver` | Teste | GLFW invisível | `TestingMouseInput` | Não |

### Problemas Comuns e Soluções
| Problema | Solução |
|---|---|
| GLEW失败 com core profile | Usar `glewExperimental = GL_TRUE` antes de `glewInit()` |
| Alto uso de VRAM com texturas grandes | Downscale + usar mipmaps com `glGenerateMipmap` |
| Driver crash ao compilar shader | Verificar `GL_COMPILE_STATUS` e `GL_LINK_STATUS` |
| Contexto OpenGL não criado | Verificar suporte a OpenGL 3.3+ com `glxinfo` |

## Ideias reutilizáveis para MakaiCode
- O padrão `VideoDriver` + `Output` + `OutputViewport` separa a lógica de criação de janela da lógica de renderização — permite suportar X11 e Wayland com o mesmo código de renderização.
- `glfwSwapInterval(0)` como padrão para wallpapers sem vsync (menor latência), `glfwSwapInterval(1)` para wallpapers com animações suaves.
- `glObjectLabel` em modo debug para nomear objetos OpenGL — facilita profiling com RenderDoc/apitrace.
- Fallback: se `GLEW_VERSION_4_5` não estiver disponível, usar `glReadPixels` em vez de `glReadnPixels`.

## O que NÃO se aplica
- Não se aplica a rendering de aplicativos com janela que precisam de VSync obrigatório e feedback do usuário.
- Não se aplica a engines de jogo com renderização em tempo real que exigem latência mínima — wallpapers toleram frame skipping.
- APIs como Vulkan nativo, Direct3D, Metal não são usadas — o motor usa exclusivamente OpenGL 3.3+ core profile.
