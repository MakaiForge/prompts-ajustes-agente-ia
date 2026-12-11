# Estratégias de Cache

## Objetivo
Documentar as estratégias de cache utilizadas na wallpaper engine para texturas, framebuffers, shaders e comunicação IPC, visando reduzir latência e consumo de recursos no motor C++/OpenGL.

## Conceitos-chave
- **TextureCache**: classe que mantém um `std::map<std::string, std::shared_ptr<const TextureProvider>>` indexado por nome de arquivo — resolve texturas sob demanda
- **FBOProvider**: provedor de FBOs que mantém `std::map<std::string, std::shared_ptr<CFBO>>` — FBOs cacheados por nome com escala, formato e tamanho
- **Shader Cache**: `ShaderUnit` armazena o código final compilado em `m_final` (std::string) após pipeline glslang → SPIR-V → SPIRV-Cross
- **Cache Key Strategy**: textura → hash do path do arquivo (string key); FBO → nome definido no effect.json (`_rt_QuarterCompoBuffer1`); shader → filename + combos
- **Album Thumbnail Cache**: `TextureCache` mantém `m_previousThumbnail` e `m_currentThumbnail` para transição suave entre wallpapers
- **Reference Counting**: `CTexture::incrementUsageCount()`/`decrementUsageCount()` controla playback de texturas de vídeo (mpv) — textura só toca quando alguém está usando
- **Session Caching**: estado da sessão anterior persistido em disco via `WallpaperState` (JSON)
- **IPC Caching**: cachear respostas de tRPC para queries caras na UI Electron; invalidar em mudança de wallpaper

## Como funciona
### TextureCache
```cpp
class TextureCache final : Helpers::ContextAware {
    std::shared_ptr<const TextureProvider> resolve (const std::string& filename);
    void store (const std::string& name, std::shared_ptr<const TextureProvider> texture);
private:
    std::map<std::string, std::shared_ptr<const TextureProvider>> m_textureCache = {};
    std::shared_ptr<const AlbumTexture> m_previousThumbnail = nullptr;
    std::shared_ptr<const AlbumTexture> m_currentThumbnail = nullptr;
};
```
- `resolve()`: busca textura no cache; se não encontrada, carrega do filesystem via `AssetLocator`
- `store()`: registra textura manualmente no cache
- Chave: path do arquivo (ex: `"textures/particles/halo_6.png"`)
- `AlbumTexture`: tipo especial para thumbnails de álbum com transição animada

### FBOProvider
```cpp
class FBOProvider {
    std::shared_ptr<CFBO> create (const FBO& base, uint32_t flags, glm::vec2 size);
    std::shared_ptr<CFBO> create (const std::string& name, TextureFormat format, uint32_t flags,
                                   float scale, glm::vec2 realSize, glm::vec2 textureSize);
    std::shared_ptr<CFBO> alias (const std::string& newName, const std::string& original);
    std::shared_ptr<CFBO> find (const std::string& name) const;
private:
    const FBOProvider* m_parent;
    std::map<std::string, std::shared_ptr<CFBO>> m_fbos = {};
};
```
- `create()`: instancia `CFBO` com framebuffer, depthbuffer, textura OpenGL
- `alias()`: cria apelido para um FBO existente — útil para compatibilidade entre effects
- `find()`: busca FBO por nome (ex: `"_rt_QuarterCompoBuffer1"`) — se não achar, consulta `m_parent`
- `m_parent`: chain de providers (wallpaper → scene → effect) — lookup hierárquico

### Shader Cache
- `ShaderUnit::compile()`: retorna `m_final` — o código GLSL 330 compilado via glslang+SPIRV-Cross é armazenado para reuso
- `ShaderUnit::preprocess()`: processa includes/combos uma vez, armazena em `m_preprocessed`
- Se o mesmo shader for usado por múltiplos passes com mesmos combos, o `Shader` é recriado — não há cache de programas OpenGL compilados entre passes diferentes (cada `CPass` tem seu próprio `m_programID`)

### Session Caching
- `WallpaperState` serializa estado do wallpaper em JSON entre execuções
- Shaders WE (GLSL 450) são recompilados via glslang+SPIRV-Cross a cada sessão — não há cache persistente de SPIR-V em disco

### IPC Caching (UI Electron)
- Respostas tRPC para queries caras são cacheadas com invalidation explícita ao trocar wallpaper
- `electron-store` para persistência de estado entre sessões

## Ideias reutilizáveis para MakaiCode
- O `TextureCache` com `std::map<string, shared_ptr<const TextureProvider>>` evita carregar mesma textura múltiplas vezes — padrão obrigatório para qualquer motor de wallpaper.
- `FBOProvider` com lookup hierárquico (parent chain) permite que effects compartilhem FBOs sem duplicação.
- `alias` no `FBOProvider`: permite que um effect referencie o mesmo FBO com nomes diferentes.
- Texture Reference Counting: `CTexture::incrementUsageCount()`/`decrementUsageCount()` — padrão útil para assets compartilhados entre múltiplos objetos.
- IPC Cache com validação por timestamp: antes de reutilizar resposta tRPC, verificar se a wallpaper atual é a mesma.

## O que NÃO se aplica
- Não se aplica a caches de nível de aplicação como HTTP caching ou browser caches — a cache do MakaiCode é de assets GPU (texturas, FBOs, shaders).
- Não se aplica a estratégias de cache de banco de dados SQL — não usa SQLite no pipeline de renderização.
- IPC Cache com ETag não se aplica a comunicação em tempo real entre main e renderer process (tRPC) — aplica-se apenas a consultas que retornam dados estáticos.
- Ao contrário de engines wgpu/Vulkan que cacheiam SPIR-V em disco, o motor OpenGL recompila shaders via glslang toda sessão — não há cache persistente de shaders compilados.
