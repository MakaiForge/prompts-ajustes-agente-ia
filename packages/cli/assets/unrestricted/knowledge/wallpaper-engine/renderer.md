# Pipeline de Renderização de Wallpaper

## Objetivo
Documentar a estrutura do pipeline de renderização desde o JSON de configuração do wallpaper até a apresentação no framebuffer, incluindo camadas, efeitos e gerenciamento de FBOs no motor C++/OpenGL.

## Conceitos-chave
- **RenderContext**: classe central que orquestra renderização de cada frame — gerencia `VideoDriver`, `TextureCache`, wallpapers por monitor
- **CWallpaper**: classe base abstrata para todos os tipos de wallpaper — `CScene` (JSON+JS), `CVideo` (libmpv), `CWeb` (CEF/Chromium)
- **Tipos de wallpaper**: `CScene` (JSON scene com objetos: CImage, CParticle, CSound, CText), `CVideo` (reprodução via mpv), `CWeb` (páginas web via CEF)
- **Layer Objects**: `CImage` (estática), `CParticle` (sistema de partículas), `CSound` (áudio), `CText` (texto animado)
- **Effect Types**: efeitos aplicados por `CPass` — XRay (termal), Bloom (glow), Tint (colorização), VHS (retro), Glitch (distorção digital), Blur (gaussiano)
- **FBOProvider**: provedor de FBOs que cacheados por nome, com suporte a `alias` e criação dinâmica
- **CFBO**: wrapper de framebuffer object OpenGL com textura associada, escala, formato
- **Driver**: `VideoDriver` (abstract) → `GLFWOpenGLDriver` (X11), `WaylandOpenGLDriver` (Wayland), `TestingOpenGLDriver` (testes)
- **Performance targets**: 1 FPS mínimo idle, 60 FPS ativo, budget de VRAM <4GB

## Como funciona
1. **Parser**: JSON de configuração do wallpaper é parseado e `CWallpaper::fromWallpaper()` cria a instância correta (`CScene`, `CVideo`, ou `CWeb`).
2. **RenderContext::render()**: itera sobre todos os wallpapers registrados por monitor.
3. **CWallpaper::render()**: configura o framebuffer de destino, chama `renderFrame()` virtual.
4. **CScene::renderFrame()**: desenha objetos por ordem de renderização, aplica efeitos via `CPass`, usa `FBOProvider` para FBOs intermediários.
5. **Blit final**: o resultado é blitado para o framebuffer da janela via shader fullscreen.
6. **GLFW swap**: `glfwSwapBuffers()` apresenta o frame no monitor.

O pipeline completo:
```
scene.json → Scene Parser → CScene → renderFrame() → CPass (effects) → FBO chain → blit → glfwSwapBuffers
```

### Estrutura das classes principais
```cpp
class RenderContext {
    void render (OutputViewport* viewport);
    void setWallpaper (const std::string& display, std::shared_ptr<CWallpaper> wallpaper);
    std::shared_ptr<const TextureProvider> resolveTexture (const std::string& name);
    Drivers::VideoDriver& m_driver;
    std::map<std::string, std::shared_ptr<CWallpaper>> m_wallpapers;
    std::unique_ptr<TextureCache> m_textureCache;
};

class CWallpaper : public ContextAware, public FBOProvider {
    void render (const glm::ivec4& viewport, bool vflip);
    virtual void renderFrame (const glm::ivec4& viewport) = 0;
    void setupFramebuffers ();
    void setupShaders ();
    GLuint m_vaoBuffer;
    GLuint m_destFramebuffer;
    std::shared_ptr<const CFBO> m_sceneFBO;
};

class VideoDriver {
    virtual Output::Output& getOutput () = 0;
    virtual void dispatchEventQueue () = 0;
    virtual uint32_t getFrameCounter () const = 0;
};
```

## Ideias reutilizáveis para MakaiCode
- O modelo `FBOProvider` com criação de FBOs por nome + `alias` pode ser reutilizado em qualquer projeto que precise de renderização em múltiplos passes com FBOs intermediários (pós-processamento, color grading, etc.).
- `CWallpaper::setupFramebuffers()`: ao detectar mudança de tamanho de monitor, redimensionar todos os FBOs associados antes do próximo frame.
- O padrão `RenderContext` + `VideoDriver` separa a lógica de renderização do contexto de janela — permite usar o mesmo código em X11, Wayland, e testes.

## O que NÃO se aplica
- Não se aplica a renderizadores de aplicativos interativos que precisam de input handling por frame.
- Não se aplica a engines que renderizam diretamente no swapchain sem passes de pós-processamento (FBO pool torna-se desnecessário sem effects).
- Não se aplica a pipelines de compilação de shader — é sobre runtime rendering, não preprocessamento de shaders.
