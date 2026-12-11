# Padrões de Organização de Código no MakaiCode (C++)

## Objetivo
Documentar os padrões de organização do código C++ no MakaiCode Wallpaper Engine, incluindo estrutura de diretórios por subsistema, convenções de header/source, e contratos de classe.

## Conceitos-chave
- Cada subsistema é um diretório com header `.h` + source `.cpp` emparelhados
- Namespace aninhado por subsistema: `WallpaperEngine::Render::Shaders`
- Classes abstratas (interfaces) em headers, implementações concretas em `.cpp`
- Todos os tipos de wallpaper herdam de `CWallpaper` (classe base abstrata)
- Drivers seguem padrão Strategy: interface `VideoDriver`, implementações `GLFWOpenGLDriver`, `WaylandOpenGLDriver`
- Virtual FS usa padrão Adapter: `Container` base, `Directory`, `Package`, `Virtual`
- Helpers reutilizáveis ficam em `Helpers/` dentro de cada subsistema
- Testes Catch2 em `Testing/Cases/` com harness em `Testing/Harnesses/`

## Como funciona

**Organização por subsistema** (8 diretórios principais em `src/WallpaperEngine/`):
| Diretório | Header principal | Source principal | Padrão |
|---|---|---|---|
| `Application/` | `WallpaperApplication.h` | `WallpaperApplication.cpp` | Facade + Context |
| `Render/` | `CWallpaper.h`, `RenderContext.h` | `CWallpaper.cpp` | Abstract Base + Strategy |
| `Render/Drivers/` | `GLFWOpenGLDriver.h` | `GLFWOpenGLDriver.cpp` | Strategy |
| `Render/Shaders/` | `Shader.h`, `ShaderUnit.h` | `Shader.cpp`, `ShaderUnit.cpp` | Compiler + Builder |
| `Audio/` | `AudioContext.h` | `AudioContext.cpp` | Facade |
| `Scripting/` | `ScriptEngine.h` | `ScriptEngine.cpp` | Adapter (QuickJS C API) |
| `FileSystem/` | `Container.h` | - | Adapter |
| `Data/` | Parsers em `Data/Parsers/` | `*Parser.cpp` | Visitor + Builder |

**Convenções de código**:
- Todo header tem `#pragma once` (não usa include guards tradicionais)
- Namespace segue diretório: `WallpaperEngine::Render::Shaders::ShaderUnit`
- Membros privados prefixados com `m_`: `m_context`, `m_renderContext`
- Unique pointers para ownership: `std::unique_ptr<RenderContext>`
- Getters com `[[nodiscard]]` para evitar descarte acidental de retorno
- Factory methods estáticos: `CWallpaper::fromWallpaper()`
- Métodos virtuais puros para interface: `virtual void renderFrame() = 0`

**Estrutura típica de um módulo**:
```
Render/
├── CWallpaper.h          ← classe base abstrata
├── CWallpaper.cpp        ← implementação comum (FBO, UV, shaders)
├── Wallpapers/
│   ├── CScene.h          ← CWallpaper concreto (Scene/JSON/QuickJS)
│   ├── CScene.cpp
│   ├── CVideo.h          ← CWallpaper concreto (MPV)
│   ├── CVideo.cpp
│   ├── CWeb.h            ← CWallpaper concreto (CEF)
│   └── CWeb.cpp
├── Shaders/
│   ├── Shader.h          ← loader de shader (combos + compile)
│   ├── Shader.cpp
│   ├── ShaderUnit.h      ← preprocessing + GLSL
│   ├── ShaderUnit.cpp
│   ├── GLSLContext.h     ← glslang + SPIRV-Cross wrapper
│   ├── GLSLContext.cpp
│   └── Variables/        ← ShaderVariable (float, vec2, vec3, vec4, int)
│       ├── ShaderVariable.h
│       ├── ShaderVariableFloat.cpp
│       ├── ShaderVariableVector2.cpp
│       └── ...
├── Drivers/
│   ├── GLFWOpenGLDriver.h  ← driver OpenGL via GLFW
│   ├── GLFWOpenGLDriver.cpp
│   ├── WaylandOpenGLDriver.h
│   ├── WaylandOpenGLDriver.cpp
│   ├── VideoDriver.h        ← interface de driver de vídeo
│   ├── VideoDriver.cpp
│   ├── Detectors/           ← FullScreenDetector (X11/Wayland)
│   └── Output/              ← OutputViewport, GLFWWindowOutput, X11Output, WaylandOutput
├── Objects/
│   ├── CImage.h / .cpp      ← objeto imagem
│   ├── CParticle.h / .cpp   ← sistema de partículas
│   ├── CSound.h / .cpp      ← objeto de som
│   ├── CText.h / .cpp       ← texto renderizado
│   ├── Effects/
│   │   ├── CPass.h / .cpp   ← pass de efeito (shader + FBO)
│   │   └── ...
│   └── CRenderable.h        ← classe base de objetos renderizáveis
├── Helpers/
│   └── ContextAware.h       ← mixin para objetos com contexto
├── TextureCache.h / .cpp    ← cache de texturas OpenGL
├── FBOProvider.h            ← interface para provedor de FBO
├── CFBO.h / .cpp            ← framebuffer object
├── RenderContext.h / .cpp   ← contexto global de render
└── WallpaperState.h         ← estado do wallpaper (UV, scaling, clamp)
```

## Ideias reutilizáveis para MakaiCode
- Manter a proporção de 1:1 header/source — headers com interface pública, sources com implementação.
- Usar `[[nodiscard]]` em TODOS os getters e métodos que retornam valores que não devem ser ignorados.
- Factory methods estáticos evitam construtores públicos complexos e permitem validação antes da criação.
- O padrão Strategy para drivers (GLFW vs Wayland) permite adicionar novos backends sem tocar no código existente.
- Namespace aninhado por diretório facilita navegação e evita colisão de nomes em projetos grandes.
- Manter `Helpers/` em cada subsistema para código reutilizável local, não global.

## O que NÃO se aplica
- Não se aplica ao frontend Electron (TypeScript/React) — a UI tem sua própria estrutura de módulos.
- Não se aplica a headers-only libraries ou projetos que não usam a separação header/source.
- Não se aplica a projetos que usam outro padrão de naming (ex.: snake_case, m_ prefix diferente).
