# Estrutura de Assets do Wallpaper Engine

## Objetivo
Documentar a estrutura completa de assets do Wallpaper Engine (WE) para poder identificar, classificar e renderizar wallpapers no motor C++/OpenGL, incluindo o sistema de arquivos virtual (`FileSystem::Container`) e o resolvedor de assets (`AssetLocator`).

## Conceitos-chave
- **FileSystem::Container**: sistema de arquivos virtual que monta adaptadores (`Directory`, `Package`, `Virtual`) em pontos de montagem
- **AssetLocator**: classe que resolve assets (shaders, texturas, includes) dentro do container — recebe um `ContainerUniquePtr` no construtor
- **Adaptadores de Filesystem**: `DirectoryAdapter` (pasta real), `PackageAdapter` (arquivo .pkg), `VirtualAdapter` (VFS em memória)
- **Categorias de assets**: effects/ (122 effects), materials/ (~50 subpastas), models/ (~9), shaders/ (200+), scenes/, presets/, particles/, zcompat/
- **Tipos de wallpaper**: scene (CScene — JSON+JS/QuickJS), video (CVideo — mpv), web (CWeb — CEF/Chromium), image (CImage)
- **Container/AssetLocator**: cada wallpaper tem seu próprio `AssetLocator` que sabe resolver assets relativos ao seu diretório
- **ShaderUnit**: classe que processa o shader GLSL — resolve `#include`, `[COMBO]`, `#require`, extrai parâmetros de uniforms via `// {"material":"name","default":VAL}`

## Como funciona
### FileSystem::Container
```cpp
class Container {
    ReadStreamSharedPtr read (const std::filesystem::path& path) const;
    std::string readString (const std::filesystem::path& path) const;
    std::filesystem::path physicalPath (const std::filesystem::path& path) const;
    AdapterSharedPtr mount (const std::filesystem::path& path, const std::filesystem::path& mountPoint);
    VirtualAdapter& getVFS () const;
    void registerAdapterFactory (FactoryUniquePtr factory);
};
```
- Monta diretórios reais via `mount("/path/to/assets", "/")`
- `PackageAdapter` lê arquivos .pkg (container binário)
- `VirtualAdapter` permite montar arquivos em memória
- Resolve caminhos procurando em cada mountpoint na ordem de montagem

### AssetLocator
```cpp
class AssetLocator {
    explicit AssetLocator (ContainerUniquePtr filesystem);
    std::string vertexShader (const std::filesystem::path& filename) const;
    std::string fragmentShader (const std::filesystem::path& filename) const;
    std::string includeShader (const std::filesystem::path& filename) const;
    ReadStreamSharedPtr texture (const std::filesystem::path& filename) const;
    std::string readString (const std::filesystem::path& filename) const;
    std::filesystem::path physicalPath (const std::filesystem::path& path) const;
};
```
- `vertexShader()`: lê e retorna source GLSL do vertex shader
- `fragmentShader()`: lê e retorna source GLSL do fragment shader
- `includeShader()`: lê arquivos de include GLSL (ex: `common.h`, `common_blending.h`)
- `texture()`: retorna `ReadStreamSharedPtr` para textura .tex
- `physicalPath()`: resolve caminho virtual para caminho real (útil para mpv que precisa de arquivo real)

### Pipeline de carregamento de assets
```
Workshop directory/
  → Container::mount("/path/to/workshop/", "/")
    → AssetLocator(container)
      → CWallpaper::fromWallpaper()
        → CScene (scene.json parse)
          → ShaderUnit (carrega shaders .vert/.frag via AssetLocator)
          → CTexture (carrega .tex via AssetLocator)
          → CPass (resolve materiais, texturas, FBOs)
```

### Estrutura de diretórios no WE assets
```
assets/
├── effects/         → 122 effects (blur, blend, xray, fire, nitro, waterflow, etc.)
├── materials/       → model definitions, effect materials, gradients, particles, fonts
├── models/          → model JSON files (NTR_Call_Lingerie_23.json, util/)
├── shaders/         → GLSL vertex/fragment shaders (base/, effects/, HLSL/, editor/)
│   ├── common.h         → utilitários GLSL (hsv2rgb, rgb2hsv, rotateVec2)
│   ├── common_blending.h → funções de blending (ApplyBlending, Desaturate)
│   ├── common_pbr.h     → physically-based rendering helpers
│   └── common_vertex.h  → vertex shader helpers
├── scenes/          → scene templates (gifs, modeleditor, particleeditor)
├── presets/         → particle presets (abstract, bubbles, clock, fire, fog)
├── particles/       → particle texture assets
├── fonts/           → font assets
└── scripts/         → JS classes and modules (QuickJS)
```

### Cada wallpaper Workshop contém:
```
project.json      → metadados (título, tipo, tags, rating, workshopid)
scene.json        → descrição da cena (camera, objects, effects, general)
preview.jpg       → thumbnail
audio/            → arquivos de áudio (.ogg)
video/            → arquivos de vídeo (.webm)
source/           → assets fonte (se houver)
js/               → JavaScript do editor (QuickJS)
```

## Ideias reutilizáveis para MakaiCode
- **AssetLocator + Container**: abstrai a origem do arquivo (disco real, .pkg, VFS) — o código de renderização nunca precisa saber se o asset veio de um diretório ou pacote.
- **Classificação de tipo via project.json**: ler `"type"` para criar `CScene`, `CVideo`, ou `CWeb` — `CWallpaper::fromWallpaper()` é a factory.
- **Cada wallpaper tem seu próprio AssetLocator**: resolução de caminhos relativos correta — shaders e texturas são resolvidos a partir do diretório do wallpaper.
- **ShaderUnit::preprocess()**: resolve `#include "common_blending.h"`, expande `[COMBO]`, parseia `// {"material":"name"}` para uniform metadata — tudo em uma passada de pré-processamento.
- **Constant shader values**: `constantshadervalues` no scene.json mapeia para uniforms do shader via `CPass::setupShaderVariables()`.
- **User properties**: propriedades expostas ao usuário em project.json → general.properties → mapear para uniforms via `constantshadervalues` no scene.json.

## O que NÃO se aplica
- O sistema de arquivos do WE é complexo com muitos arquivos redundantes (previews múltiplos, HTML editor, JS bundle) — MakaiCode não precisa de tudo.
- WE usa GLSL 450 com extensões proprietárias — o `GLSLContext::toGlsl()` compila para SPIR-V via glslang e transpila de volta para GLSL 330 via SPIRV-Cross.
- O editor web do WE (index.html, js/, style/) é irrelevante para renderização.
- WE usa OpenGL/WebGL; o motor roda OpenGL 3.3 core profile nativo — sem WebGL.
- O formato `scene.pkg` compactado não é usado em runtime — o motor lê `scene.json` diretamente.
