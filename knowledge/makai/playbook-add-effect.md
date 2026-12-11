## Objetivo
Guia passo-a-passo para adicionar um novo efeito de pós-processamento ao motor C++ MakaiCode, seguindo o mesmo padrão dos 32 efeitos existentes.

## Conceitos-chave
- Efeitos são implementados como `CPass` (render pass) que age sobre um `CImage`
- Cada efeito tem: declaração JSON (declarations.json), parâmetros, shaders (vertex+fragment), CPass concreto
- Shaders usam sistema COMBO: variantes compiladas em tempo de carga evitando if-else no shader
- Pipeline de efeitos: CImage → [Pass 1 → Pass 2 → ... → Pass N] → FBOutput
- 32 efeitos catalogados em `effects-catalog.md`

## Como funciona

### Estrutura de um Efeito
```
declarations.json
└── "effects" → [ { "name": "meu_efeito", "group": "blur", "parameters": [...] } ]

Render/Objects/Effects/
├── CPass.h / CPass.cpp           (base class)
├── CMeuEfeitoPass.h / .cpp       (seu efeito concreto)
└── ...

Shaders/meu_efeito/
├── vertex.glsl                   (vs_meu_efeito, geralmente passthrough)
└── fragment.glsl                 (fs_meu_efeito com #version 330 + combos)
```

### Passo a Passo

### 1. Adicionar declaração em declarations.json
```json
{
  "name": "meu_efeito",
  "group": "blur",
  "parameters": [
    { "name": "intensity", "type": "vec4", "default": [1.0, 0.0, 0.0, 0.0] },
    { "name": "sampleCount", "type": "vec4", "default": [8.0, 0.0, 0.0, 0.0] }
  ]
}
```

### 2. Criar o CPass concreto
```cpp
// Render/Objects/Effects/CMeuEfeitoPass.h
#pragma once
#include "Render/Objects/Effects/CPass.h"

class CMeuEfeitoPass : public CPass {
public:
    CMeuEfeitoPass (CImage* image, const nlohmann::json& params);
    void render () override;

    static CPass* create (CImage* image, const nlohmann::json& params);
    
private:
    float m_intensity;
    int m_sampleCount;
};
```

### 3. Implementar o CPass
```cpp
// Render/Objects/Effects/CMeuEfeitoPass.cpp
#include "CMeuEfeitoPass.h"
#include "Render/Shaders/Shader.h"
#include "Render/FBOProvider.h"

CMeuEfeitoPass::CMeuEfeitoPass (CImage* image, const nlohmann::json& params)
    : CPass (image, params) {
    m_intensity = params.value ("intensity", 1.0f);
    m_sampleCount = static_cast<int> (params.value ("sampleCount", 8.0f));
}

void CMeuEfeitoPass::render () {
    auto* fbo = getFBOProvider ()->request (...);
    fbo->startRender ();
    
    getShader ()->setUniform ("intensity", m_intensity);
    getShader ()->setUniform ("sampleCount", m_sampleCount);
    
    drawQuad ();
    fbo->endRender ();
}

// Registro automático via factory attribute
static bool registered = [] () {
    CPass::registerType ("meu_efeito", CMeuEfeitoPass::create);
    return true;
} ();
```

### 4. Criar shaders
```glsl
// Shaders/meu_efeito/fragment.glsl
#version 330
//DISTORT COMBO_COUNT 2

uniform sampler2D sFramebuffer;
uniform float intensity;

in vec2 vUV;
out vec4 FragColor;

// COMBO 0: desligado
// COMBO 1: ligado

void main () {
#if COMBO_ACTIVE_0
    vec4 color = texture (sFramebuffer, vUV);
#endif
#if COMBO_ACTIVE_1
    vec4 color = texture (sFramebuffer, vUV + vec2 (intensity * 0.01, 0.0));
#endif
    FragColor = color;
}
```

### 5. Registrar no EffectParser
O parser existente (`EffectParser.cpp`) já usa factory registration:
```cpp
// Se o CPass se registrou via __attribute__((constructor)),
// o EffectParser automaticamente encontra "meu_efeito" no map
CPass* pass = CPass::create ("meu_efeito", image, effectJson);
```
Não precisa modificar EffectParser — só implementar o método `create` estático.

### 6. Compilar e testar
```bash
cd motor && cmake -DCMAKE_BUILD_TYPE=Debug -S . -B build && make -j$(nproc) -C build

# Testar com wallpaper que usa o novo efeito
./build/output/makai-wallpaperengine --scene-path /caminho/wallpaper
```

## Ideias reutilizáveis para MakaiCode
- **Factory automática**: Adicionar novo efeito = 1 .h + 1 .cpp + shaders + declarations.json. Nada mais.
- **Shader COMBO**: Use `#if COMBO_ACTIVE_N` em vez de if-else no shader — a variante certa é compilada, sem overhead runtime
- **CPass::create()**: Método estático que retorna `CPass*` — o parser descobre o tipo pelo nome

## O que NÃO se aplica
- **Efeitos de cena vs pós-processo**: Este playbook cobre efeitos de pós-processo (CPass em CImage). Efeitos de cena (partículas, luzes) usam objetos C++ diferentes (CParticle, etc.)
- **Shaders com geometry/tessellation**: Motor usa GLSL 330 core — sem geometry shaders ou tessellation
- **Compute shaders**: GL 3.3 não suporta compute shaders
