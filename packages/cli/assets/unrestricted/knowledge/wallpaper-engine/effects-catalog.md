## Objetivo
Catalogar todos os 32 efeitos de pós-processamento do Wallpaper Engine com sua função, parâmetros e como são implementados no shader GLSL.

## Conceitos-chave
- Cada efeito tem: `effect.json` (metadados + passes + fbos + dependências), `materials/` (shader references), `shaders/` (.vert + .frag), `preview/` (project.json demo)
- Efeitos usam o sistema de COMBO para variantes (ex: `BLENDMODE` para modo de mesclagem)
- Efeitos encadeados: uma imagem pode ter múltiplos efeitos em série, cada um com seus próprios passes
- FBOs intermediários: cada efeito pode criar FBOs temporários para processamento multi-passo

## Como funciona — estrutura de um efeito

### effect.json (ex: nitro)
```json
{
  "version": 1,
  "replacementkey": "nitro",
  "name": "ui_editor_effect_nitro_title",
  "group": "colorize",
  "passes": [{"material": "materials/effects/nitro.json"}],
  "dependencies": ["materials/effects/nitro.json", "shaders/effects/nitro.frag", "shaders/effects/nitro.vert"]
}
```

### material.json (do effect)
```json
{
  "passes": [{
    "shader": "effects/nitro",
    "blending": "normal",
    "depthtest": "disabled",
    "depthwrite": "disabled",
    "cullmode": "nocull"
  }]
}
```

### Shader (nitro.frag)
```glsl
// [COMBO] {"material":"ui_editor_properties_blend_mode","combo":"BLENDMODE","type":"imageblending","default":22}
// [COMBO] {"material":"ui_editor_properties_write_alpha","combo":"WRITEALPHA","type":"options","default":0}
uniform sampler2D g_Texture0;  // input texture
uniform float g_BlendFactor;   // blend intensity [0-1]
uniform sampler2D g_Texture1;  // overlay texture (nitro)
uniform sampler2D g_Texture2;  // alpha mask
```

## Catálogo de 32 efeitos por grupo

### Grupo `colorize` (cor)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `nitro` | Oversaturação neon estilo corrida | BlendFactor, BlendMode, overlay texture |
| `tint` | Tonalização uniforme | color (RGBA), alpha, BlendMode |
| `vhs` | Efeito VHS/glitch | Scanline intensity, chromatic shift, noise |
| `xray` | Raio-X com contorno | BlendMode, color, brightness, threshold |
| `opacity` | Controle de opacidade | alpha [0-1] |
| `colorkey` | Chroma key (fundo verde/azul) | keyColor, threshold, smoothness |

### Grupo `blur` (desfoque)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `blur` | Desfoque gaussiano simples | size, quality |
| `blurprecise` | Desfoque gaussiano preciso | size, samples |
| `blurradial` | Desfoque radial (zoom/rotação) | center, angle, intensity |
| `motionblur` | Desfoque de movimento | direction, intensity, samples |

### Grupo `distort` (distorção)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `fisheye` | Efeito olho de peixe | intensity, zoom |
| `perspective` | Correção de perspectiva | corners (4 pontos) |
| `spin` | Rotação da imagem | angle, speed |
| `skew` | Cisalhamento | x, y, pivot |
| `swing` | Balanço pendular | amplitude, speed, axis |
| `transform` | Transformação 2D (escala, rotação, posição) | position, scale, rotation |
| `twirl` | Torção espiral | center, radius, angle |

### Grupo `light` (luz)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `godrays` | Raios divinos (crepuscular) | density, decay, weight, exposure |
| `lightshafts` | Raios de luz volumétricos | position, density, decay, exposure |
| `reflection` | Reflexo estilo espelho | direction, distortion, fade |
| `refraction` | Refração tipo vidro | bump map, intensity, distortion |
| `shine` | Brilho superficial | position, size, color, angle |
| `glitter` | Brilho cintilante | size, intensity, density, speed |

### Grupo `motion` (movimento)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `cloudmotion` | Nuvens animadas | texture (cloud map), speed, direction, scale |
| `waterflow` | Fluxo de água | texture (flow map), speed, direction |
| `foliagesway` | Balanço de vegetação | wind direction, speed, amplitude |
| `pulse` | Pulsação (respiração) | rate, min, max, color |

### Grupo `detect` (detecção)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `cursorripple` | Onda no cursor do mouse | radius, speed, amplitude, decay |
| `depthparallax` | Efeito 3D com movimento do mouse | depth map, strength |
| `edgedetection` | Detecção de bordas (sobel) | threshold, color, width |
| `localcontrast` | Contraste local | strength, radius, threshold |

### Grupo `fire` (fogo)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `fire` | Chamas animadas | speed, scale, intensity, colors |
| `fluid` (fluidsimulation) | Simulação de fluido | speed, viscosity, source intensity |

### Grupo `blend` (mesclagem)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `blend` | Mesclagem de duas imagens/telas | BlendMode, BlendFactor, source texture |
| `blendgradient` | Mesclagem com gradiente | gradient texture, direction, BlendMode |
| `shake` | Tremulação de tela | intensity, speed, axis |
| `chromaticaberration` | Aberração cromática | intensity, direction |

### Grupo `simulate` (simulação)
| Efeito | Descrição | Parâmetros chave |
|--------|-----------|------------------|
| `clouds` | Geração procedural de nuvens | coverage, density, speed, color |
| `iris` | Íris de abertura/fechamento | center, radius, smoothness |
| `filmgrains` | Grão de filme | intensity, size, monochrome |
| `_empty` | Efeito vazio (placeholder) | — |

### Código relevante
- `/mnt/b850fe7f-288f-4205-b8ea-0a0dafea098a/SteamLibrary/steamapps/common/wallpaper_engine/assets/effects/` — cada subpasta é um efeito
- Cada effect contém: `effect.json`, `materials/`, `preview/`, `shaders/` (.vert + .frag)
- `shaders/common.h` — funções utilitárias (hsv2rgb, rotateVec2, greyscale)
- MakaiCode: `Render/Objects/Effects/CPass.cpp/.h` — executor de passes de efeito

## Ideias reutilizáveis para MakaiCode
- **Efeitos como pipeline de passes encadeados**: cada efeito é uma série de passes GLSL com FBOs intermediários. MakaiCode já implementa isso via `CPass`.
- **COMBO system permite variantes sem duplicar shaders**: um shader com `BLENDMODE` 0-30 cobre todos os modos de mesclagem.
- **Efeitos podem ter preview**: cada um tem `preview/project.json` que demonstra o efeito — útil para testar implementação.
- **Materiais de efeito são independentes**: podem ser usados em qualquer cena que tenha os shaders necessários.
- **Grupos lógicos**: MakaiCode pode implementar apenas os grupos mais usados (colorize, blur, light) primeiro.

## O que NÃO se aplica
- **Simulação de fluido (fluidsimulation)**: requer múltiplos passes e FBOs de ping-pong — complexidade alta.
- **Mesh distortion (puppet)**: efeitos não operam em malhas 3D, apenas em texturas 2D.
- **Efeitos de áudio**: nenhum efeito do catalog processa áudio — são todos visuais.
