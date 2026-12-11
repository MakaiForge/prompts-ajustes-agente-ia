# Arquitetura MakaiCode Wallpaper Engine (Motor C++)

## Objetivo
Descrever a arquitetura do motor C++ do MakaiCode Wallpaper Engine, que usa OpenGL 4.x com GLFW/GLEW, CMake como build system, e suporta 3 tipos de wallpaper: Scene (JSON + JavaScript via QuickJS), Video (via MPV/libmpv), e Web (via CEF/Chromium).

## Conceitos-chave
- Stack: C++17, OpenGL 4.x, GLEW + GLFW, CMake
- 3 tipos de wallpaper: `CScene` (JSON + QuickJS), `CVideo` (MPV), `CWeb` (CEF)
- Shaders: GLSL → glslang → SPIR-V → SPIRV-Cross → GLSL por driver
- Desktop integration: X11 atoms (`_NET_WM_WINDOW_TYPE_DESKTOP`, `_NET_WM_STATE_BELOW`, `_NET_WM_STATE_STICKY`), ShapeInput vazio, periodic restack
- Audio: SDL2 + PulseAudio detection/recording
- Scripting: QuickJS com objetos expostos (Console, Engine, Input, Scene, Properties)
- FileSystem: Virtual FS com adapters Directory/.pkg/Virtual
- Testes: Catch2 framework
- Dependências principais: CEF v135, LZ4, FFMPEG, Freetype, GLFW, X11, Wayland (opcional)

## Como funciona
```
WallpaperApplication (entrypoint)
  │
  ├── ApplicationContext (args, config, playlists)
  │
  ├── setupOutput() → GLFWOpenGLDriver / WaylandOpenGLDriver
  │     └── Cria janela + contexto OpenGL + X11 atoms
  │
  ├── loadBackgrounds() → Project → CWallpaper
  │     ├── CScene   (JSON parser → objects → materials → effects → QuickJS)
  │     ├── CVideo   (MPV/libmpv playback loop)
  │     └── CWeb     (CEF browser instance)
  │
  ├── setupAudio() → AudioContext + SDLAudioDriver + PlaybackRecorder
  ├── setupBrowser() → WebBrowserContext (CEF)
  │
  └── render loop:
        ├── render() → CWallpaper::renderFrame()
        │     ├── CScene:  QuickJS update() → objects → materials → FBO passes
        │     ├── CVideo:  MPV frame → OpenGL texture
        │     └── CWeb:    CEF frame → OpenGL texture
        ├── blit to output
        └── swap buffers
```

**Estrutura de diretórios** (`src/WallpaperEngine/`):
| Diretório | Responsabilidade |
|---|---|
| `Application/` | WallpaperApplication, ApplicationContext, estado do app |
| `Render/` | RenderContext, CWallpaper, CScene/CVideo/CWeb, Shaders, Drivers, FBO pool, Texture cache |
| `Render/Drivers/` | GLFWOpenGLDriver, WaylandOpenGLDriver, VideoDriver, FullScreenDetector |
| `Render/Shaders/` | Shader, ShaderUnit, GLSLContext (glslang + SPIRV-Cross), Variables |
| `Audio/` | AudioContext, AudioStream, SDLAudioDriver, PulseAudio detector |
| `Input/` | InputContext (mouse tracking via X11 QueryPointer) |
| `Scripting/` | QuickJS engine: ScriptEngine, ConsoleObject, InputObject, SceneObject, Properties |
| `WebBrowser/` | WebBrowserContext, CEF integration (BrowserApp, RenderHandler, SchemeHandler) |
| `Data/` | Parsers (Project, Scene, Material, Effect, Model), Builders, Model types, DynamicValue |
| `FileSystem/` | Virtual FS: Directory, Package (.pkg), Virtual adapters, AssetLocator |
| `Assets/` | Asset locator e exceções de carga |
| `Media/` | MediaSource, DBusMediaSource (detecção de mídia) |
| `Logging/` | Logger estruturado |
| `Testing/` | Catch2 test cases: PropertyParser, MouseCoordinates, RenderHarness |

**Data model** (`Data/Model/`):
```
Project → Wallpaper[] → Objects[] → Materials[] → Effects[] → Passes[]
                                          ↓
                                    Properties
                                          ↓
                                    DynamicValues (interpolação com constantes)
```

O Wallpaper Engine carrega um arquivo `project.json` que descreve todos os backgrounds, seus tipos (scene/video/web), propriedades, efeitos, materiais e configurações de áudio.

## Ideias reutilizáveis para MakaiCode
- A separação por drivers (GLFW / Wayland / Output) permite suportar múltiplos backends de janela sem alterar o core do renderer.
- O Virtual FS com adapters Directory/Package/Virtual desacopla a origem dos assets do código que os consome.
- O pipeline de shaders (glslang → SPIR-V → SPIRV-Cross) roda em tempo de execução e não exige pré-compilação.
- O data model baseado em Project → Wallpaper → Objects → Materials → Effects → Properties → DynamicValues é extensível para novos tipos de wallpaper ou efeitos.
- QuickJS como engine de scripting permite que wallpapers scene sejam programáveis em JavaScript sem depender de V8/Node.

## O que NÃO se aplica
- Não se aplica à UI Electron (React/TypeScript) — o motor C++ é standalone, comunica-se com a UI via CLI + JSON-lines.
- Não se aplica a wallpapers de vídeo que não usam MPV/libmpv.
- Não se aplica a projetos que não usam OpenGL ou que usam DirectX/Vulkan exclusivamente.
- Não se aplica a scripting engines diferentes de QuickJS (ex.: Lua, Python).
