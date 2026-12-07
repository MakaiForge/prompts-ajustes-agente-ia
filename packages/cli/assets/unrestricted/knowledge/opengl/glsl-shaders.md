## Objetivo
Documentar o pipeline de compilação de shaders GLSL no motor MakaiCode: do `.vert`/`.frag` original do Wallpaper Engine até o programa OpenGL linkado.

## Conceitos-chave
- **GLSL 330**: versão alvo, compatível com hardware de 2012+
- **Dialect WE**: `mul(x,y) = y*x`, `lerp = mix`, `frac = fract`, `saturate = clamp(x,0,1)`, `texSample2D = texture`, `float2/3/4 = vec2/3/4`, `CAST2/3/4`, etc.
- **Combo system**: `// [COMBO] {"combo":"NAME","default":1}` gera `#define NAME 1`
- **`#include`**: substituído inline antes do `main()`, com suporte a aninhamento
- **`#require`**: módulos gerados em C++ (ex: `LightingV1` → stub que retorna vec3(0))
- **glslang + SPIRV-Cross**: alternativa de compilação via GLSL → SPIR-V → GLSL (re-target)
- **Auto-mapping**: `gl_Position` preservado, `gl_FragColor` → `out_FragColor`
- **Varying compat**: vertex `vec2` + fragment `vec4` → vertex upgrade pra `vec4` com zero/one padding

## Como funciona
1. `ShaderUnit` recebe código-fonte + combos + constantes + texturas
2. `preprocess()` — substitui `gl_FragColor`, processa includes, requires, combos, parâmetros
3. `compile()` — monta o código final com header + defines + dialect macros + código processado
4. Header: `#version 330`, `precision highp float`, `#define mul(x,y) ((y)*(x))`, etc.
5. `CWallpaper::setupShaders()` — compila shaders embutidos de blit (vertex+fragment simples)
6. Pass via `CPass` compila shaders completos do WE: `glCreateShader` → `glShaderSource` → `glCompileShader` → check → `glCreateProgram` → `glAttachShader` → `glLinkProgram`
7. Após link, shaders são dettached e deletados; programa é mantido
8. `GLSLContext::toGlsl()` — pipeline alternativo: GLSL → glslang → SPIR-V → SPIRV-Cross → GLSL

### Código relevante
- `ShaderUnit.cpp:22-58` — SHADER_HEADER com todas as macros do dialect WE
- `ShaderUnit.cpp:648-722` — método `compile()`
- `CWallpaper.cpp:67-181` — `setupShaders()` compilação OpenGL direta
- `GLSLContext.cpp:134-193` — pipeline glslang + SPIRV-Cross
- `ShaderUnit.cpp:136-311` — `preprocessIncludes()` com parsing recursivo
- `ShaderUnit.cpp:357-377` — `#require LightingV1` stub

## Ideias reutilizáveis para MakaiCode
- **Dialect macros em header fixo**: em vez de transpilar GLSL, define macros que mapeiam WE → GLSL padrão. Mais simples e sem transpiler.
- **Combo system com default discovery**: shaders declaram combos via JSON, motor descobre defaults e propaga como `#define`
- **gl_FragColor → out_FragColor**: substituição simples por string que funciona pra 99% dos shaders
- **Varying vec2→vec4 compat**: quando fragment espera vec4 mas vertex emite vec2, o motor detecta e faz o upgrade automaticamente
- **Include recursivo**: `#include` pode referenciar outros includes; motor faz duas passagens
- **Shader compilation error handling**: log dos erros via `sLog.error` e retorno de par vazio `{"",""}` sem crash

## O que NÃO se aplica
- **glslang + SPIRV-Cross**: pipeline de retarget não é usado no caminho principal (só compilação direta GLSL). Serve pra compatibilidade futura com Vulkan/Metal
- **GLSL 450**: glslang usa target 450, mas o output do SPIRV-Cross é 330 — isso permite shaders mais modernos em hardware antigo
- **`#require LightingV1`**: é um stub que retorna zero — a iluminação dinâmica da cena não é suportada ainda
