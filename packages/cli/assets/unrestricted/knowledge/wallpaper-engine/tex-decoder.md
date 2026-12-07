# Decodificador de Textura .tex (Formato Wallpaper Engine)

## Objetivo
Documentar o formato proprietário de textura `.tex` usado pelo Wallpaper Engine e a pipeline de decodificação para conversão em textura OpenGL utilizável pelo motor C++.

## Conceitos-chave
- **Container format**: formato próprio da WE que encapsula metadados e dados de textura comprimidos
- **Compressão**: suporta DXT (S3TC), BCn e formatos raw sem compressão
- **Pipeline de decodificação**: LZ4 decompression → detecção de formato de compressão → descompressão de blocos S3TC → upload como textura OpenGL
- **Fallback**: em caso de falha na decodificação, criar textura 1×1 branca — nunca crashar, um wallpaper deve sempre funcionar
- **GPU upload**: textura resultante é armazenada como `GLuint` com formato `GL_RGBA8`
- **CTexture**: classe C++ que encapsula o ciclo de vida da textura (header → OpenGL texture → resolução)

## Como funciona
1. Ler bytes magic do arquivo `.tex` para identificar o formato da container.
2. Decomprimir a seção de dados com LZ4.
3. Detectar o formato de compressão nos dados (DXT1/3/5, BC1/3/5, etc.).
4. Descomprimir blocos S3TC para dados RGBA8 brutos.
5. Criar textura OpenGL com `GL_RGBA8`.
6. Fazer upload dos dados RGBA8 para a GPU via `glTexImage2D`.

```
.tex file
  → LZ4 decompress
  → Compressed texture data
    → DXT decode (se comprimido com DXT)
      → Raw RGBA8 data
        → glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, data)
          → GLuint texture ID
```

### Estrutura da classe CTexture
```cpp
class CTexture final : public TextureProvider, public Helpers::ContextAware {
    explicit CTexture (RenderContext& context, TextureUniquePtr header);
    GLuint getTextureID (uint32_t imageIndex) const;
    uint32_t getTextureWidth (uint32_t imageIndex) const;
    uint32_t getTextureHeight (uint32_t imageIndex) const;
    void incrementUsageCount () const;  // controla playback de vídeo
    void decrementUsageCount () const;  // libera mpv quando não usado
    void update () const;  // atualiza frames de texturas animadas
private:
    TextureUniquePtr m_header;
    GLuint* m_textureID = nullptr;
    GLPlayerUniquePtr m_player;  // player mpv para texturas de vídeo
    GLint setupInternalFormat () const;
    void setupOpenGLParameters (uint32_t textureID) const;
};
```

## Ideias reutilizáveis para MakaiCode
- A pipeline de decodificação pode ser encapsulada em `CTexture::CTexture()` — abstraindo LZ4 + DXT + upload em uma única chamada de construtor.
- O fallback de textura 1×1 branca como política de resiliência deve ser padrão em qualquer carregador de assets do MakaiCode: nunca crashar por asset corrompido.
- Cache de texturas decodificadas via `TextureCache` (mapeia `std::string` → `std::shared_ptr<const TextureProvider>`) para evitar repetir LZ4 + DXT decode entre sessões.
- Texturas de vídeo usam `mpv` via `GLPlayer` — o `incrementUsageCount`/`decrementUsageCount` controla playback por referência.

## O que NÃO se aplica
- Não se aplica a formatos de textura modernos como KTX2/Basis Universal que usam supercompression + transcoding.
- Não se aplica a texturas geradas proceduralmente pelo MakaiCode (não precisam de decodificação de container .tex).
- Compressão BCn/ASTC para mobile não é relevante — wallpaper engine roda em desktop com GPUs dedicadas via OpenGL 3.3+ core profile.
