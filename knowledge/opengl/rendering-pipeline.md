## Objetivo
Documentar o pipeline de renderização completo do motor MakaiCode: como uma cena Wallpaper Engine é transformada em comandos OpenGL do frame loop até o swapchain.

## Conceitos-chave
- **RenderContext**: orquestrador central, recebe `VideoDriver + WallpaperApplication + MediaSource`
- **VideoDriver (abstract)**: interface que define `dispatchEventQueue()`, `getOutput()`, `getFramebufferSize()`
- **Output/OutputViewport**: abstração de tela/monitor — cada viewport tem nome, posição global, tamanho lógico, scale
- **CWallpaper**: wallpaper individual com VAO, VBOs, shader program, scene FBO
- **CImage**: layer de imagem com sistema de passes + efeitos encadeados + ping-pong FBO
- **CPass**: passo de renderização único com shader + blendingMode + geometry callback
- **VAO**: `glGenVertexArrays(1, &m_vaoBuffer)` — único VAO por wallpaper
- **VBOs**: position (3 float), texcoord (2 float) para quad de 6 vértices (2 triângulos)
- **Frame throttling**: FPS alvo via `usleep` com `minimumTime = 1.0/maximumFPS`

## Como funciona
1. `WallpaperApplication::update()` → `RenderContext::render(viewport)` → `viewport->makeCurrent()`
2. `CWallpaper::render()`:
   - `updateUVs()` — recalcula UVs baseado em viewport/vflip/scaling
   - `renderFrame(sceneViewport)` — renderiza toda a cena no scene FBO
   - Blit do scene FBO pro output: `glBindFramebuffer(GL_FRAMEBUFFER, m_destFramebuffer)`, desenha quad texturizado
3. Scene rendering (`CScene::renderFrame()`):
   - Para cada imagem: `CImage::render()` → itera `m_passes`
   - Cada CPass: bind FBO destino → bind shader → set uniforms → bind textures → geometry callback → `glDrawArrays/glDrawElements`
4. Frame loop (`GLFWOpenGLDriver::dispatchEventQueue()`):
   - `glClear` no framebuffer principal
   - `update()` cada viewport
   - `glReadPixels/glReadnPixels` se `haveImageBuffer()`
   - `glfwSwapBuffers()`
   - `glfwPollEvents()`
   - usleep(FPS cap)
5. Output system: `OutputViewport` gerencia nome, `makeCurrent()`, `swapOutput()`, posição global
6. Multi-monitor: cada viewport tem seu viewport GL (`glViewport`) e destino FBO

### Código relevante
- `RenderContext.cpp:17-40` — método `render()`
- `GLFWOpenGLDriver.cpp:171-231` — `dispatchEventQueue()`
- `CWallpaper.cpp:199-308` — `render()` com UV + blit
- `CImage.cpp:909-950` — `render()` com iteração de passes
- `CScene.cpp` — renderização de cena com múltiplos objetos

## Ideias reutilizáveis para MakaiCode
- **VAO único + VBOs dinâmicos**: VAO criado uma vez, VBOs atualizados com `glBufferData(GL_DYNAMIC_DRAW)` quando UVs mudam — evita alocações.
- **Scene FBO + blit**: renderizar cena off-screen e depois blitar pro output permite reaproveitar o mesmo render pra múltiplas viewports.
- **UV update lazy**: `m_state.hasChanged()` só recalcula UVs se viewport/dimensões mudaram — evita trabalho redundante.
- **glPushDebugGroup/glPopDebugGroup**: `RenderContext.cpp:23`, `CWallpaper.cpp:210` — organizam o frame no RenderDoc.
- **ColorMask para alpha**: último pass usa `glColorMask(true,true,true,false)` pra preservar alpha zero.
- **Span mode**: UVs são recalculados por viewport quando wallpaper está em modo span (multi-monitor).

## O que NÃO se aplica
- **glDepthTest**: desligado (`glDisable(GL_DEPTH_TEST)`) — wallpapers são 2D, sem profundidade
- **glCullFace**: desligado — quads têm facing variado
- **glBlend**: desligado no blit final — blending é feito nos passes intermediários via `CPass::setBlendingMode()`
- **Semântica de Core Profile**: motor usa VAO obrigatório (`glGenVertexArrays`) mesmo que seja o default VAO
