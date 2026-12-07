# Compilação de Shaders WE → GLSL (via glslang + SPIRV-Cross)

## Objetivo
Documentar o pipeline de compilação de shaders do Wallpaper Engine (.wend) para GLSL 330, passando pelo pré-processador C++ (ShaderUnit), compilação via glslang para SPIR-V e retradução via SPIRV-Cross para GLSL compatível com o driver.

## Conceitos-chave
- [COMBO] block → expansão para `#define` no pré-processador (ShaderUnit::preprocessVariables)
- `#include` resolver → AssetLocator busca arquivos `.glsl` no Virtual FS (ShaderUnit::preprocessIncludes)
- `#require` resolver → geração de módulos GLSL inline (ex.: LightingV1 stub em ShaderUnit::resolveRequireModule)
- Dialect macros via `#define` no SHADER_HEADER: `mul(x,y)`, `saturate(x)`, `texSample2D`, `lerp`, `frac`, etc.
- Compilação: GLSL → glslang → SPIR-V 1.5 → SPIRV-Cross → GLSL 330
- Parâmetros de shader extraídos de comentários `// {"material":"name","default":VAL}` (ShaderUnit::parseParameterConfiguration)
- Combos descobertos e combos definidos por configuração são mergeados antes da compilação
- Varying compatibility: vertex vec2 → fragment vec4 automaticamente (applyLinkedVaryingCompatibility)
- Fragment TexCoord vec2 compatibility para effects do WE (applyFragmentTexCoordCompatibility)

## Como funciona
```
WE Shader (.wend)
  │
  ├── ShaderUnit::preprocess()
  │     ├── preprocessIncludes()    ← resolve #include via AssetLocator
  │     ├── preprocessRequires()    ← resolve #require (ex.: LightingV1)
  │     └── preprocessVariables()   ← extrai [COMBO] + uniforms metadata
  │
  ├── ShaderUnit::compile()
  │     ├── SHADER_HEADER → #version 330 + macros dialect:
  │     │     #define mul(x,y) ((y)*(x))
  │     │     #define saturate(x) (clamp(x,0.0,1.0))
  │     │     #define texSample2D texture
  │     │     #define lerp mix
  │     │     #define frac fract
  │     │     #define float2 vec2
  │     │     #define CAST2(x) (vec2(x))
  │     │     ...
  │     ├── FRAGMENT/VERTEX defines:
  │     │     Vertex: #define attribute in / #define varying out
  │     │     Fragment: out vec4 out_FragColor; / #define varying in
  │     ├── Combo injection → #define NOME valor (override, config, discovered, linked)
  │     ├── applyLinkedVaryingCompatibility() ← ajusta vec2→vec4 se fragment espera vec4
  │     └── applyFragmentTexCoordCompatibility() ← .xy em v_TexCoord para effects
  │
  ├── GLSLContext::toGlsl(vertex, fragment)
  │     ├── glslang::TShader parse (EShSourceGlsl, EShTargetOpenGL_450, EShTargetSpv_1_5)
  │     ├── glslang::TProgram link
  │     ├── GlslangToSpv() → SPIR-V binary
  │     ├── spirv_cross::CompilerGLSL → GLSL 330 output
  │     └── Retorna pair{vertexGLSL, fragmentGLSL} + original como comentário (#if 0)
  │
  └── Shader::vertex() / Shader::fragment()
        └── Retorna código compilado (cache em ShaderUnit::m_final)
```

### Extras de metadata
```
// [COMBO] {"combo":"FLAG_NAME","default":1}
// {"material":"name","default":"1 1 1 1"}   ← uniform metadata
```

### macro SHADER_HEADER (ShaderUnit.cpp)
```cpp
#define SHADER_HEADER(filename) \
    "#version 330\n" \
    "precision highp float;\n" \
    "#define mul(x, y) ((y) * (x))\n" \
    "#define saturate(x) (clamp(x, 0.0, 1.0))\n" \
    "#define texSample2D texture\n" \
    "#define lerp mix\n" \
    "#define frac fract\n" \
    "#define CAST2(x) (vec2(x))\n" \
    "#define float2 vec2\n" \
    "#define float3 vec3\n" \
    "#define float4 vec4\n" \
    // ... + log10, atan2, fmod, ddx, ddy
```

### Arquivos envolvidos
| Arquivo | Função |
|---|---|
| `Render/Shaders/ShaderUnit.h/.cpp` | Pré-processador + compile() + compatibility |
| `Render/Shaders/GLSLContext.h/.cpp` | Wrapper glslang → SPIR-V → SPIRV-Cross |
| `Render/Shaders/Shader.h/.cpp` | Loader de shader (vertex + fragment pair) |
| `Render/Shaders/Variables/` | ShaderVariableFloat, Vector2, Vector3, Vector4, Integer |
| `Data/Parsers/ShaderConstantParser.cpp` | Parse de constantes de shader do project.json |

## Ideias reutilizáveis para MakaiCode
- O pré-processador com [COMBO] blocks usando `#define` no header é uma forma simples e eficaz de configurar shaders sem modificar o código fonte.
- A abordagem de macros (em vez de reescrever o AST) é mais leve e compatível com qualquer compilador GLSL.
- O pipeline glslang → SPIR-V → SPIRV-Cross permite aceitar GLSL como entrada e produzir GLSL otimizado para qualquer versão/driver.
- A extração de metadata de uniforms a partir de comentários JSON mantém metadados próximos ao código sem quebrar compatibilidade.
- As funções de compatibility (varying vec2→vec4, TexCoord .xy) resolvem problemas reais de shaders de workshop sem modificar o shader original.
- O header com macros dialect (#define mul, saturate, etc.) pode ser reaproveitado em qualquer projeto que processe shaders WE.

## O que NÃO se aplica
- Não se aplica a shaders nativos GLSL que não usam o dialect do Wallpaper Engine.
- Não se aplica a pipelines que usam DirectX/HLSL ou Metal — este pipeline é específico GLSL.
- Não se aplica a runtime de efeitos (CPass, FBO passes) — isso é execução, não compilação.
- Não se aplica a gestão de assets ou pacotes PKG — isso é cobertura do FileSystem/.
