# CEF/Chromium Integration — MakaiCode Wallpaper Engine

## Objetivo
Documentar a integração do Chromium Embedded Framework (CEF) no motor MakaiCode: como wallpapers Web são criados, renderizados e gerenciados. Cobre `WebBrowserContext`, `BrowserApp`, `WPSchemeHandler`, RenderHandler para OpenGL, input forwarding, e o ciclo de vida completo.

## Conceitos-chave
- **CEF 135.0.17**: Chromium embarcado (binário pré-compilado, download automático via CMake)
- **Off-screen rendering**: `windowless_rendering_enabled = true` — CEF renderiza em buffer de memória, não em janela nativa
- **WPSchemeHandler**: protocolo customizado `wp{workshopId}://root/{file}` para servir arquivos do wallpaper
- **OnPaint → OpenGL**: buffer RGBA do CEF sobe para GPU via `glTexImage2D()` dentro do RenderHandler
- **BrowserApp**: derivado de `CefBrowserProcessHandler` — configura flags Chromium + registra schemes
- **SubprocessApp**: gerencia processos filho do CEF (`--type=zygote`, `--type=utility`)
- **RenderHandler**: implementa `CefRenderHandler` — recebe `OnPaint()` com o buffer renderizado
- **CWeb**: classe de wallpaper derivada de `CWallpaper` — gerencia browser CEF por wallpaper
- **Cache UUID**: diretório temporário único por execução — sem persistência entre sessões

## Como funciona

### Inicialização (WebBrowserContext)
```
WallpaperApplication::setupBrowser()
  → WebBrowserContext::WebBrowserContext()
    1. CefMainArgs com argc/argv
    2. CefCommandLine → verifica --type switch
       - Sem --type → BrowserApp (processo principal)
       - Com --type → SubprocessApp (processo filho)
    3. CefExecuteProcess() → fork. Se exit >= 0, exit()
    4. CefSettings:
       - root_cache_path = pasta temporária UUID
       - windowless_rendering_enabled = true
       - no_sandbox = true
    5. CefInitialize()
  → WebBrowserContext::~WebBrowserContext() → CefShutdown()
```

### Criação de browser (CWeb)
```
WallpaperApplication::prepareOutputs()
  → new CWeb()
    1. setupFramebuffers() → cria FBO _rt_FullFrameBuffer
    2. new RenderHandler(this)  → recebe OnPaint()
    3. new BrowserClient(renderHandler)
    4. CefBrowserHost::CreateBrowserSync(window_info, client,
         "wp{id}://root/index.html", settings)
```

### Render loop (por frame)
```
CWeb::renderFrame(viewport)
  1. setSize(viewport.z, viewport.w) se tamanho mudou
     → glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, ...)
     → m_browser->GetHost()->WasResized()
  2. updateMouse(viewport) → forward mouse para CEF
  3. glBindFramebuffer(GL_FRAMEBUFFER, this->getWallpaperFramebuffer())
  4. CefDoMessageLoopWork() → processa fila CEF, aciona OnPaint()
```

### RenderHandler::OnPaint → OpenGL upload
```cpp
void RenderHandler::OnPaint(..., const void* buffer, ...) {
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, this->texture());  // 👆 usa getWallpaperFramebuffer()
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, w, h, 0,
                 GL_BGRA_EXT, GL_UNSIGNED_BYTE, buffer);
    glBindTexture(GL_TEXTURE_2D, 0);
}
```
⚠️ **Bug detectado**: `texture()` retorna `getWallpaperFramebuffer()` (FBO ID) em vez de `getWallpaperTexture()` (texture ID). `glBindTexture` com FBO ID é comportamento indefinido.

### WPSchemeHandler (protocolo customizado)
```
URL: wp{workshopId}://root/{filename}
Ex: wp2857273906://root/index.html

WPSchemeHandlerFactory::Create() → WPSchemeHandler(project)

WPSchemeHandler::Open():
  1. Parseia URL → host + path
  2. Remove '/' inicial → filename
  3. Detecta MIME type via MimeTypes::getType()
  4. AssetLocator::read(file) → busca em:
     - Diretório do wallpaper
     - scene.pkg (LZ4 compactado)
     - gifscene.pkg
     - assets/
     - Current dir
  5. callback->Continue()
```

### Chromium flags (BrowserApp::OnBeforeCommandLineProcessing)
```
--disable-features=IsolateOrigins,HardwareMediaKeyHandling,...RendererCodeIntegrityEnabled,site-per-process
--disable-gpu-shader-disk-cache
--disable-site-isolation-trials
--disable-web-security           → ⚠️ desabilita CORS
--remote-allow-origins=*
--autoplay-policy=no-user-gesture-required   → áudio automático
--disable-background-timer-throttling         → timers mesmo em background
--disable-backgrounding-occluded-windows
--disable-background-media-suspend
--disable-renderer-backgrounding
```

### Input forwarding (mouse apenas)
```cpp
void CWeb::updateMouse(const ivec4& viewport) {
    CefMouseEvent evt;
    evt.x = clamp((int)(pos.x - viewport.x), 0, viewport.z);
    evt.y = viewport.w - clamp((int)(pos.y - viewport.y), 0, viewport.w);
    // Y invertido: OpenGL (0=bottom) → CEF (0=top)

    m_browser->GetHost()->SendMouseMoveEvent(evt, false);    // sempre envia
    if (leftClick changed)
        m_browser->GetHost()->SendMouseClickEvent(evt, MBT_LEFT, released, 1);
    if (rightClick changed)
        m_browser->GetHost()->SendMouseClickEvent(evt, MBT_RIGHT, released, 1);
}
```
❌ **Não há forwarding de teclado** (SendKeyEvent)
❌ **Não há forwarding de scroll** (SendMouseWheelEvent)

### Dependências (CMake)
```cmake
# CMakeLists.txt motor
CEF Version:  135.0.17+gcbc1c5b+chromium-135.0.7049.52
Download:     DownloadCEF() → binário pré-compilado
Platform:     linux64, linuxarm64, macosx64/arm64, windows64
Flags:        -std=c++20, -rdynamic
Linking:      libcef_lib (libcef.so) + libcef_dll_wrapper
Removido:     libvulkan.so.1 (incompatível com sistema)
```

### Arquivos chave
| Caminho | Descrição |
|---|---|
| `WebBrowser/WebBrowserContext.h/.cpp` | Contexto CEF (init/shutdown) |
| `WebBrowser/CEF/BrowserApp.h/.cpp` | BrowserApp + SubprocessApp + flags Chromium |
| `WebBrowser/CEF/BrowserClient.h/.cpp` | Cliente CEF (fornece RenderHandler) |
| `WebBrowser/CEF/RenderHandler.h/.cpp` | OnPaint → OpenGL upload |
| `WebBrowser/CEF/WPSchemeHandler.h/.cpp` | Protocolo wp{id}:// customizado |
| `WebBrowser/CEF/WPSchemeHandlerFactory.h/.cpp` | Factory do scheme handler |
| `Render/Wallpapers/CWeb.h/.cpp` | Wallpaper web (browser + renderFrame) |
| `Render/CWallpaper.h` | Base class (FBO, texture) |
| `Application/WallpaperApplication.cpp` | setupBrowser() |
| `CMakeLists.txt` (motor) | Build + download CEF |
| `CMakeModules/DownloadCEF.cmake` | Download automático |

## Ideias reutilizáveis para MakaiCode

- **WPSchemeHandler pattern**: protocolo customizado `wp{id}://` para servir assets de dentro de pacotes `.pkg` — reutilizável para qualquer conteúdo que precise ser servido via URL a partir de arquivos compactados
- **CefExecuteProcess fork**: padrão de processo separado para renderização — se um dia o motor precisar isolar processos de wallpaper, este é o modelo
- **OnPaint → OpenGL `glTexImage2D`**: upload de frame off-screen para OpenGL via callback — padrão para qualquer engine que queira embarcar conteúdo web renderizado
- **AssetLocator integration**: resolver arquivos via busca em múltiplas fontes (diretório → .pkg → assets) — padrão de resolução de assets reutilizável
- **Cache UUID por sessão**: pasta temporária única evita corrupção de cache entre execuções

## O que NÃO se aplica
- **CEF é pesado**: ~150MB+ de binários, 1s+ init — não usar se apenas scene/video wallpapers forem necessários (só inicializa se houver web wallpaper)
- **Sem JavaScript bindings CEF**: não há `CefV8Handler` — scripts JS do wallpaper web não se comunicam com C++. Cena web vs cena scene são sistemas mutuamente exclusivos.
- **--disable-web-security**: flag insegura deliberada para compatibilidade com wallpapers da Workshop — não usar em contexto que exija segurança
- **Sem persistência de sessão**: cookies, cache, localStorage são perdidos entre execuções (cache UUID muda)
- **Sem input de teclado**: wallpapers web interativos (ex: jogos) não recebem eventos de teclado
- **CefDoMessageLoopWork por frame**: overhead em multi-monitor com múltiplos web wallpapers
