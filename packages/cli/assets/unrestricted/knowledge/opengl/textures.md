## Objetivo
Documentar a criação, upload e gerenciamento de texturas OpenGL no motor MakaiCode, incluindo o decoder `.tex` (DXT + LZ4), o `TextureCache` e o `AlbumTexture`.

## Conceitos-chave
- **CTexture**: wrapper de textura que gerencia `GLuint* m_textureID[]` (uma por imageIndex)
- **Formatos**: DXT1/3/5 → `GL_COMPRESSED_RGBA_S3TC_DXT*_EXT`, ARGB8888 → `GL_RGBA8`, R8 → `GL_RED`, RG88 → `GL_RG`
- **Mipmaps**: texturas têm múltiplos mipmaps; `setupOpenGLParameters` configura `GL_TEXTURE_BASE/MAX_LEVEL`
- **Flags**: `ClampUVs` → `GL_CLAMP_TO_EDGE`, `NoInterpolation` → `GL_NEAREST`, `Anisotropy` → `GL_TEXTURE_MAX_ANISOTROPY = 8.0f`
- **Video textures**: usam `GLPlayer` (mpv) que renderiza diretamente no `GLuint` via `glGenTextures(1, ...)`
- **Cache**: `TextureCache::resolve(filename)` busca em todos os projetos → `TextureParser::parse()` → `CTexture`
- **Album art**: `AlbumTexture` é uma textura dinâmica atualizada via callback de `MediaSource`
- **stb_image**: usado para formatos de imagem comuns (png/jpg) detectados via `freeImageFormat`

## Como funciona
1. `CTexture` construtor recebe `TextureUniquePtr` (parseado de `.tex` binário)
2. `setupResolution()` calcula vec4 de resolução baseado em isAnimated/gif/texture size
3. `setupInternalFormat()` mapeia enum `TextureFormat` → `GLint` (ex: DXT5 → GL_COMPRESSED_RGBA_S3TC_DXT5_EXT)
4. Para video: `glGenTextures(1)`, `setupOpenGLParameters(0)`, `GLPlayer` com `MemoryStreamProtocol`
5. Para imagem: `glGenTextures(imageCount, m_textureID)`, itera images/mipmaps
6. `glTexImage2D` para RGBA8/R8/RG8; `glCompressedTexImage2D` para DXT1/3/5
7. `setupOpenGLParameters()`: binding + wrap + filter + anisotropy + mipmap range
8. `TextureCache::resolve()`: cache lookup → se não encontrado, busca em assetLocator de cada projeto → parse → store
9. Destrutor: `glDeleteTextures`, `m_player.reset()` primeiro (mpv usa texture ID)

### Código relevante
- `CTexture.cpp:13-43` — construtor (video vs imagem)
- `CTexture.cpp:48-106` — loop de mipmaps + glTexImage2D/glCompressedTexImage2D
- `CTexture.cpp:143-165` — `setupInternalFormat()` mapeamento
- `CTexture.cpp:167-194` — `setupOpenGLParameters()` filtering/wrap/anisotropy
- `TextureCache.cpp:59-94` — `resolve()` com cache + parse
- `AlbumTexture.cpp` — textura de album art dinâmica

## Ideias reutilizáveis para MakaiCode
- **DPI/alignment fix**: `glPixelStorei(GL_UNPACK_ALIGNMENT, 1)` para `GL_RED` — necessário porque R8 tem 1 byte/pixel mas GL assume 4
- **Video texture lifecycle**: `incrementUsageCount` / `decrementUsageCount` controla init/play/stop do mpv
- **Cache de texturas**: `std::map<std::string, std::shared_ptr<const TextureProvider>>` com busca lazy
- **glObjectLabel**: nomear texturas em debug ajuda no RenderDoc (`TextureCache.cpp:28`)
- **Fallback texture**: quando textura não é encontrada, idealmente retornar checker pattern (TODO no código)

## O que NÃO se aplica
- **`GL_R8` e `GL_RG8`**: formatos de canal único/duplo usados por texturas de dados (não cor); requerem `glPixelStorei` manual
- **FreeImage**: não é usado diretamente; `FIF_UNKNOWN` detecta se é imagem comum e delega pra stb_image
- **Textures animadas (gif)**: têm `imageCount > 1`, cada frame como mipmap separado, com spritesheet cols/rows
- **Puppet mesh textures**: usam VBOs separados para posição/UV, não seguem o pipeline normal de CTexture
