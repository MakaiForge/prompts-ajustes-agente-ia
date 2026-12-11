# Sistema de Efeitos do Wallpaper Engine

## Objetivo
Documentar o sistema de efeitos do Wallpaper Engine no motor C++/OpenGL: como `CPass`, `CFBO`, `FBOProvider`, `Shader` e `GLSLContext` trabalham juntos para processar passes de pós-processamento.

## Conceitos-chave
- **Arquitetura de passes**: cada effect define uma cadeia de render passes que processam a imagem passo a passo
- **CPass**: classe que executa um único pass — compila shader, configura blending/depth/cull, bind de texturas, desenha geometria
- **CFBO**: wrapper OpenGL de framebuffer object — contém `GLuint m_framebuffer`, `GLuint m_depthbuffer`, `GLuint m_texture`
- **FBOProvider**: provedor de FBOs cacheados — cria FBOs por nome com escala relativa ao backbuffer, suporta `alias`
- **Shader**: classe que carrega GLSL, processa combos/includes, e compila via glslang → SPIR-V → SPIRV-Cross → GLSL 330
- **GLSLContext**: singleton que gerencia `glslang::InitializeProcess()` e converte GLSL 450 → SPIR-V → GLSL 330 via `glslang` + `spirv_cross`
- **Blending modes**: `Normal`, `Additive`, `Translucent` — mapeados para `glBlendFuncSeparate`
- **Shaders são GLSL 450** com extension proprietárias — compilados para SPIR-V via glslang, depois transpilados de volta para GLSL 330 via SPIRV-Cross

## Como funciona
### Estrutura de um effect.json
```json
{
    "version": 1,
    "replacementkey": "xray",
    "passes": [{ "material": "materials/effects/xray.json" }],
    "dependencies": ["materials/effects/xray.json", "shaders/effects/xray.frag", "shaders/effects/xray.vert"]
}
```

### Pipeline de compilação de shader
1. `ShaderUnit::preprocess()` — resolve includes (`#include "common.h"`), combos (`[COMBO]`), requires (`#require "LightingV1"`)
2. `Shader` combina vertex + fragment shaders preprocessados
3. `GLSLContext::toGlsl(vertex, fragment)` — compila com glslang → SPIR-V → compila com SPIRV-Cross → GLSL 330
4. `CPass::setupShaders()` — chama `glCreateShader`/`glCompileShader`/`glCreateProgram`/`glLinkProgram`

```
GLSL 450 (WE) → ShaderUnit::preprocess() → GLSL preprocessed → glslang → SPIR-V → SPIRV-Cross → GLSL 330 → OpenGL
```

### Pipeline de renderização de um CPass
```cpp
void CPass::render () {
    glBindVertexArray (m_vao);
    setupRenderFramebuffer ();    // glBindFramebuffer, glViewport, blending/depth/cull
    setupRenderTexture ();        // glUseProgram, glActiveTexture, glBindTexture, uniforms de textura
    setupRenderUniforms ();       // glUniform* para todos os uniforms registrados
    setupRenderReferenceUniforms ();
    setupRenderAttributes ();     // glEnableVertexAttribArray, glVertexAttribPointer
    renderGeometry ();            // glDrawArrays (triângulos)
    cleanupRenderSetup ();        // glDisableVertexAttribArray, unbind textures
}
```

### FBOs no effect.json
```json
"fbos": [
    { "name": "_rt_QuarterCompoBuffer1", "scale": 4, "format": "rgba_backbuffer" },
    { "name": "_rt_QuarterCompoBuffer2", "scale": 4, "format": "rgba_backbuffer" }
]
```

- `scale`: resolução como fração do backbuffer (4 = 1/4 resolução) — economiza VRAM e fill rate
- `CFBO` armazena framebuffer, depthbuffer, texture, scale, formato
- `FBOProvider::create()` instancia `CFBO` com base nos parâmetros
- `FBOProvider::alias()` cria um apelido para o mesmo FBO (útil para compatibilidade de nomes entre effects)
- `CPass::resolveFBO()` busca FBO por nome no provider

### Materiais (materials/effects/*.json)
```json
{
    "passes": [{
        "shader": "effects/xray",
        "blending": "normal",
        "depthtest": "disabled",
        "depthwrite": "disabled",
        "cullmode": "nocull"
    }]
}
```

### Classes de efeitos (groups)
| Group | Descrição | Exemplos |
|---|---|---|
| `colorize` | Modifica cores: tint, blend, chromatic aberration, xray | tint, blend, xray, chromaticaberration |
| `blur` | Efeitos de desfoque | blur, blurprecise, blurradial |
| `animate` | Animação de tempo | waterflow, noise |
| `distort` | Distorção espacial | fisheye, perspective, twirl, skew |
| `transition` | Transições entre cenas | dissolve, wipe, push |

### Uniforms de engine (sempre disponíveis)
| Uniform | Tipo | Descrição |
|---|---|---|
| `g_ModelViewProjectionMatrix` | mat4 | transformação model-view-projection |
| `g_Texture0Resolution` | vec4 | resolução da textura principal |
| `g_PointerPosition` | vec2 | posição do mouse em screen space |
| `g_Time` | float | tempo global do frame |
| `g_AudioSpectrum64Left/Right` | float[64] | espectro de áudio |

## Ideias reutilizáveis para MakaiCode
- **FBOProvider com escala**: o sistema de passes do WE precisa de FBOs intermediários — criar FBOs com `scale=4` (1/4 da resolução) para passes caros como blur economiza fillrate significativamente.
- **CPass como unidade de renderização**: cada pass tem setup próprio de blending, depth, cull — encapsular em uma classe de pass genérica.
- **Shader compilation pipeline**: GLSL 450 → glslang → SPIR-V → SPIRV-Cross → GLSL 330 permite usar shaders WE escritos para OpenGL 450 em OpenGL 3.3 core.
- **TextureChainEntry**: sistema de fallback em cadeia para texturas — se a textura esperada não estiver pronta, usa a anterior.
- **Geometry callbacks**: `CPass` suporta `setGeometryCallback()` para objetos que precisam de geometria customizada (partículas com `glDrawArraysInstanced`).

## O que NÃO se aplica
- O WE editor (index.html, JS, CSS) é irrelevante para renderização em produção
- O sistema `zcompat` (patches de compatibilidade para web) não se aplica ao pipeline nativo OpenGL
- O formato `scene.pkg` requer deserialização binária — ainda não estudamos o formato específico
- WE usa GLSL 450 features como `texSample2D` — o `ShaderUnit::preprocess()` já converte para GLSL 330 compatível
- Blend mode `normal` é o mais simples; modos complexos (multiply, screen, overlay, etc.) requerem implementação no shader via `ApplyBlending()` em `common_blending.h`
