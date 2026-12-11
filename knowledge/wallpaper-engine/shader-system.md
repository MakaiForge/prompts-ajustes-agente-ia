## Objetivo
Documentar o sistema de shaders do Wallpaper Engine: o formato GLSL com pre-processamento COMBO, o sistema de headers compartilhados, o registro central de shaders e como o motor MakaiCode compila e executa esses shaders.

## Conceitos-chave
- **GLSL 330**: versão alvo, portável para hardware de 2012+
- **COMBO system**: diretivas `// [COMBO]` nos shaders definem variantes de compilação como `#define` macros
- **dialect WE**: macros de compatibilidade (`mul`, `lerp`, `frac`, `saturate`, `texSample2D`, `float2/3/4`, etc.)
- **declarations.json**: registro central que mapeia nome do shader → formatos de textura suportados
- **Headers compartilhados**: 14 arquivos `.h` com funções utilitárias incluídas via `#include`
- **Shader dependencies**: cada shader declara suas dependências (materiais, outros shaders)
- **Texture flags**: combinam com formatos para definir parâmetros de amostragem (wrap, filter, mipmap)
- **Declared texture formats**: rgba8888, rg88, r8, dxt5, dxt1, rg88n, rgba8888n, dxt5n

## Como funciona

### declarations.json
```json
{
  "effects/nitro": {
    "version": 3,
    "material": "materials/effects/nitro.json",
    "texture0": { "format": ["rgba8888", "dxt5"], "wrap": "repeat", "filter": "linear" },
    "texture1": { "format": ["rgba8888"], "wrap": "repeat", "filter": "linear" },
    "combo": { "BLENDMODE": { "type": "imageblending", "default": 22 } }
  }
}
```

### COMBO system (em detalhe)
```
// [COMBO] {"material":"ui_editor_properties_blend_mode","combo":"BLENDMODE","type":"imageblending","default":22}
// [COMBO] {"material":"ui_editor_properties_write_alpha","combo":"WRITEALPHA","type":"options","default":0}
```
- `material`: nome da propriedade no editor (user-facing)
- `combo`: nome da macro `#define` gerada
- `type`: tipo do combo (imageblending, options, integer)
- `default`: valor padrão quando não especificado
- No motor: `ShaderUnit::parseComboConfiguration()` descobre e registra combos

### Engine descobre combos automaticamente
1. `ShaderUnit::preprocessVariables()` — itera linhas, procura `// [COMBO]` e `uniform` com metadata JSON
2. `parseComboConfiguration()` — extrai combo + default do JSON
3. `parseParameterConfiguration()` — extrai uniforms com metadados (material, default, tipo)
4. `compile()` — gera `#define COMBONAME valor` para cada combo descoberto + override + linked

### Dialect macros (em ShaderUnit.cpp)
```cpp
#define SHADER_HEADER(filename)
    "#version 330\n"
    "precision highp float;\n"
    "#define mul(x, y) ((y) * (x))\n"
    "#define lerp mix\n"
    "#define frac fract\n"
    "#define saturate(x) (clamp(x, 0.0, 1.0))\n"
    "#define texSample2D texture\n"
    "#define float2 vec2\n#define float3 vec3\n#define float4 vec4\n"
    "#define GLSL 1\n"
```

### Headers compartilhados (14 arquivos)
| Header | Conteúdo |
|--------|----------|
| `common.h` | hsv2rgb, rgb2hsv, rotateVec2, greyscale, constantes M_PI/SQRT_2/SQRT_3 |
| `common_blending.h` | Modos de mesclagem (30+ modos: normal, add, multiply, screen, overlay, etc.) |
| `common_blur.h` | Funções de blur (gaussiano, box, radial) |
| `common_fog.h` | Cálculo de névoa |
| `common_foliage.h` | Animação de vegetação (sway) |
| `common_fragment.h` | Utilitários de fragment shader |
| `common_particles.h` | Atributos de partículas |
| `common_pbr.h` | PBR (Physically Based Rendering) |
| `common_pbr_2.h` | PBR v2 (versão extendida) |
| `common_perspective.h` | Correção de perspectiva |
| `common_vertex.h` | Utilitários de vertex shader |
| `common_composite.h` | Composição de camadas |
| `model_fragment_v1.h` | Fragment shader para modelos 3D |
| `model_vertex_v1.h` | Vertex shader para modelos 3D |

### common_blending.h (30+ modos de mesclagem)
Alguns modos suportados: `normal`, `additive`, `multiply`, `screen`, `overlay`, `softlight`, `hardlight`, `colordodge`, `colorburn`, `difference`, `exclusion`, `darken`, `lighten`, `reflect`, `glow`, `freeze`, `negate`, `subtract`, `divide`, `hue`, `saturation`, `color`, `luminosity`, etc.
Cada modo é implementado via `BLENDMODE` combo.

### Código relevante
- Steam: `assets/shaders/declarations.json` — registro central
- Steam: `assets/shaders/common*.h` — headers compartilhados
- Steam: `assets/shaders/effects/*.vert/.frag` — shaders de efeito
- Steam: `assets/shaders/base/` — shaders base de modelo 3D
- MakaiCode: `Render/Shaders/ShaderUnit.cpp` — preprocessador COMBO + dialect
- MakaiCode: `Render/Shaders/GLSLContext.cpp` — pipeline glslang + SPIRV-Cross
- MakaiCode: `Render/Objects/Effects/CPass.cpp` — executor de pass com shader

## Ideias reutilizáveis para MakaiCode
- **common_blending.h**: os 30+ modos de mesclagem estão todos em um único header — MakaiCode pode incluir diretamente, sem reimplementar.
- **declarations.json**: permite descobrir programaticamente quais texturas/formatos/combo cada shader precisa — útil para validação e UI.
- **COMBO sobre #define**: mais leve que múltiplos arquivos de shader. Uma variante por combo, combináveis.
- **Discovery automático**: MakaiCode já parseia `// [COMBO]` e uniforms com metadata — não precisa de declaração externa.
- **Headers .h compartilhados**: MakaiCode resolve `#include` no preprocessador (ShaderUnit.cpp:136) e injeta o conteúdo.
- **Sampler detection automática**: uniforms `sampler2D` com metadata geram binds de textura automaticamente.

## O que NÃO se aplica
- **HLSL fallback**: shaders em `shaders/HLSL/` são para o runtime DirectX 11 do Windows. MakaiCode (OpenGL) ignora.
- **Modelos 3D**: shaders em `shaders/base/` (model_fragment_v1.h, model_vertex_v1.h) são para renderização 3D com assimp. MakaiCode não carrega modelos 3D.
- **Geometry shaders**: 4 arquivos `.geom` existem nos assets mas não são suportados pelo motor (shader compilation sem eles).
- **Spritesheet**: `SPRITESHEET` combo existe para texturas animadas em atlas — MakaiCode usa `imageCount` multiple texture IDs em vez de atlas.
