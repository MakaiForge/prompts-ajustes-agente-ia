# Otimização de Performance para Wallpaper Engine

## Objetivo
Documentar as estratégias de otimização de performance para o motor C++/OpenGL, cobrindo FPS targets, gerenciamento de contexto OpenGL, compilação de shaders e monitoramento de recursos.

## Conceitos-chave
| Cenário | FPS Alvo | Notas |
|---|---|---|
| Idle (sem usuário) | 1 FPS | Economia de CPU/GPU |
| Ativo (usuário presente) | 60 FPS | Animações suaves |
| Wallpaper de vídeo | 30-60 FPS | Depende da fonte mpv |
| Multi-monitor | Escalar com contagem de monitores | Cada monitor = 1 render pass |

- **OpenGL Performance Tips**: formatos nativos de GPU (`GL_RGBA8`), mipmaps via `glGenerateMipmap`, cache agressivo de texturas via `TextureCache`, compressão no upload (DXT5 para alpha)
- **Driver Overhead**: minimizar chamadas `gl*` por frame — batch de draw calls, usar `glDrawArrays` com VAOs, evitar `glGetError` em produção
- **FBO Overhead**: minimizar trocas de FBO, preferir FBOs com `scale` maior (1/2, 1/4) para passes intermediários, reutilizar FBOs via `FBOProvider`
- **Shader Compilation**: pré-compilar em startup via `GLSLContext::toGlsl()`, cache de programas OpenGL em `ShaderUnit`, compilação é cara (glslang → SPIR-V → SPIRV-Cross → glCompileShader)
- **GLEW init**: `glewInit()` é caro — executar uma vez no startup do driver
- **Monitoramento**: `nvidia-smi` (NVIDIA), `radeontop` (AMD), `intel_gpu_top` (Intel) para uso de VRAM; `glGetString(GL_VERSION)` para capacidades; frame counter + `glfwGetTime()` para FPS
- **Debug**: `glObjectLabel` para nomear programas OpenGL — útil em RenderDoc/apitrace

## Como funciona
1. **Idle detection**: quando não há interação do usuário, `WallpaperApplication` reduz FPS para 1 e usa renderização mínima.
2. **Texture management**: `CTexture` carrega formatos GPU-nativos, usa `GL_RGBA8` como padrão, reutiliza texturas via `TextureCache` (mapeia `std::string → shared_ptr<const TextureProvider>`).
3. **Shader compilation pipeline**: `ShaderUnit::preprocess()` resolve includes/combos, `GLSLContext::toGlsl()` compila via glslang+SPIRV-Cross, `CPass::compileShader()` faz `glCompileShader` final.
4. **Memory budget**: limitar VRAM liberando texturas não usadas via `TextureCache::store()`, texturas de vídeo mpv são gerenciadas por reference counting (`incrementUsageCount`/`decrementUsageCount`).
5. **Profiling**: usar RenderDoc para capturar frames OpenGL — inspecionar draw calls, FBO switches, e uploads de textura.

### Problemas Comuns
| Problema | Causa | Solução |
|---|---|---|
| Stall de compilação de shader | glslang + SPIRV-Cross é caro | Compilar em background no startup |
| Alto overhead de `glGetError` | Chamado a cada frame em debug | Desabilitar em release (`#if !NDEBUG`) |
| FBO thrashing | Muitas trocas de FBO por frame | Usar `FBOProvider` com cache |
| GLEW lento | `glewExperimental = GL_TRUE` causa init mais lento | Aceitar — é uma vez só |

## Ideias reutilizáveis para MakaiCode
- Idle FPS de 1 como padrão: `WallpaperApplication` verifica estado de interação e troca para modo de baixa potência automaticamente.
- Cache de programas OpenGL no `ShaderUnit::m_final`: cada shader compilado via glslang+SPIRV-Cross é armazenado em `std::string m_final` — evitar recompilação entre frames.
- `FBOProvider` com cache de FBOs por nome + escala: reutilizar FBOs entre passes do mesmo effect evita recriação.
- `glfwSwapInterval(1)` vsync apenas para wallpapers com animação; `glfwSwapInterval(0)` para wallpapers estáticos.
- `glObjectLabel` em debug para nomear programas OpenGL — compatível com RenderDoc.

## O que NÃO se aplica
- Não se aplica a jogos que exigem frame rates consistentes e alta performance — wallpapers toleram quedas ocasionais.
- Não se aplica a renderização de aplicativos interativos onde input latency é crítico.
- Profiling com RenderDoc é uma ferramenta de desenvolvimento, não um recurso de runtime em produção.
- Otimizações específicas de Vulkan/Direct3D/Metal não se aplicam — o motor usa exclusivamente OpenGL 3.3+.
