## Objetivo
Documentar o sistema de Framebuffer Objects (FBO) do motor MakaiCode, usado para renderização off-screen de cenas, efeitos e passos de imagem.

## Conceitos-chave
- **CFBO**: wrapper de FBO que implementa `TextureProvider` — pode ser usado como input/output de passes
- **FBOProvider**: gerenciador hierárquico de FBOs com parent chain lookup e aliasing
- **Criação**: `glGenFramebuffers` + `glGenTextures` + `glTexImage2D` (null data) + `glFramebufferTexture2D` + `glDrawBuffers`
- **Transparência**: FBOs de layer são limpos com `glClearColor(0,0,0,0)` para fundo transparente
- **Verificação**: `glCheckFramebufferStatus(GL_FRAMEBUFFER)` após criação
- **Aliasing**: `FBOProvider::alias("_rt_MipMappedFrameBuffer", "_rt_FullFrameBuffer")` — reusa o mesmo FBO com nome diferente
- **Parent chain**: FBO buscado primeiro no provider local, depois no parent (scene → CWallpaper → nullptr)
- **Debug naming**: `glObjectLabel(GL_TEXTURE, ...)` em `!NDEBUG`

## Como funciona
1. `CWallpaper::setupFramebuffers()` cria `_rt_FullFrameBuffer` e alias `_rt_MipMappedFrameBuffer`
2. `CImage::setup()` cria dois FBOs por imagem (`_rt_imageLayerComposite_ID_a` / `_rt_imageLayerComposite_ID_b`) para ping-pong
3. `CFBO` construtor:
   - `glGenFramebuffers(1, &m_framebuffer)`
   - `glGenTextures(1, &m_texture)`
   - `glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, nullptr)`
   - Configura wrap/filter/anisotropy baseado em flags
   - `glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, m_texture, 0)`
   - `glDrawBuffers(1, drawBuffers)`
   - `glCheckFramebufferStatus()` — exceção se incompleto
   - `glClear(GL_COLOR_BUFFER_BIT)` com transparente
4. `FBOProvider::create()` — cria CFBO com nome, formato, flags, scale, tamanhos
5. `FBOProvider::find()` — busca local → se não achar, busca no parent recursivamente
6. Ping-pong em `CImage::pinpongFramebuffer()`: alterna entre `currentMainFBO` e `currentSubFBO`
7. Destrutor: `glDeleteTextures`, `glDeleteFramebuffers`

### Código relevante
- `CFBO.cpp:6-80` — construtor completo
- `CFBO.cpp:82-86` — destrutor
- `FBOProvider.cpp:9-16` — `create()` a partir de definição do effect
- `CWallpaper.cpp:312-323` — `setupFramebuffers()`
- `CImage.cpp:892-907` — `pinpongFramebuffer()`

## Ideias reutilizáveis para MakaiCode
- **FBO transparente**: limpar com `glClearColor(0,0,0,0)` antes de renderizar evita bordas opacas em layers
- **Parent chain lookup**: FBOProvider com referência ao provider pai permite que scenes compartilhem FBOs de efeitos
- **Aliasing**: reusar FBOs com nomes diferentes evita alocação extra — útil quando shaders referenciam `_rt_FullFrameBuffer` e `_rt_MipMappedFrameBuffer` mas apontam pro mesmo objeto
- **State save/restore**: `glGetFloatv(GL_COLOR_CLEAR_VALUE)` antes de `glClear` com cor diferente — padrão importante para não corromper estado global
- **glCheckFramebufferStatus**: verificar sempre após criar/alocar FBO; driver retorna incomplete se out-of-memory

## O que NÃO se aplica
- **Depth buffer**: `m_depthbuffer` é declarado mas nunca criado (GL_NONE) — cenas do WE não usam depth testing
- **MSAA FBOs**: não há suporte a FBOs multisample; texturas são sempre RGBA8 simples
- **Mipmaps em FBOs**: não gerados — FBOs são render targets de resolução fixa
- **Spritesheet**: FBOs retornam 0 para spritesheet values porque têm apenas uma frame
