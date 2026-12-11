## Objetivo
Entender a arquitetura técnica do sd-webui-controlnet, o plugin mais importante do ecossistema Stable Diffusion WebUI, para aplicar padrões similares de controle de renderização no MakaiCode.

## Conceitos-chave
- **ControlNet**: modelo neural que fornece sinais de condição ao UNet do Stable Diffusion durante a geração
- **Preprocessors**: módulos que transformam imagens de entrada em representações de controle (canny edge, depth, pose, lineart, etc.)
- **Control models**: arquivos .pth/.safetensors que são modelos de controle treinados ou adaptados
- **Forward hooks**: ControlNet injeta módulos adicionais no UNet via hooks nos blocos de input/middle/output
- **Control modes**: "Balanced", "My prompt is more important", "ControlNet is more important" — controlam a força do condicional vs prompt
- **Resize modes**: "Just Resize", "Crop and Resize", "Resize and Fill" — controlam como a imagem de controle é dimensionada
- **Union models**: ControlNet 1.1 com suporte a múltiplos tipos de controle num único modelo
- **IP-Adapter**: extension do ControlNet para transferência de estilo/imagem de referência

## Como funciona
Arquitetura do ControlNet no pipeline SD:
1. Preprocessor pega imagem de entrada e gera mapa de controle (ex: canny edge map)
2. Control model (encoder) processa o mapa em feature maps
3. Forward hooks injetam esses features nos blocos correspondentes do UNet
4. O UNet condiciona a geração tanto no prompt quanto no sinal de controle
5. O scheduler (CFG scale) controla o balanceamento entre prompt e controle

**Classes principais**:
- `Script` (scripts/controlnet.py): classe principal que registra o plugin no A1111
- `PlugableControlModel` (scripts/cldm.py): wrapper do modelo de controle com hooks agressivos low-VRAM
- `ControlParams` (scripts/hook.py): dataclass que passa parâmetros de controle entre módulos
- `UnetHook` (scripts/hook.py): gerencia os forward hooks no UNet
- `Preprocessor` (scripts/supported_preprocessor.py): registro e execução de preprocessors
- `ControlNetUnit` (internal_controlnet/external_code.py): dataclass que representa uma unidade de controle com todas suas configurações

**Preprocessors suportados** (annotator/):
| Preprocessor | Módulo | Descrição |
|---|---|---|
| canny | canny.py | Edge detection (Canny) |
| depth | depth_anything.py | Depth estimation |
| depth_v2 | depth_anything_v2.py | Depth V2 (UDAV2) |
| hed | hed.py | Holistically-nested edge detection |
| lineart | lineart.py | Lineart extraction |
| mlsd | mlsd.py | Multiple Line Segment Detection |
| openpose | openpose/*.py | Pose estimation keypoints |
| uniformer | uniformer.py | Semantic segmentation |
| scribble | scribble.py | Scribble/rough sketch |
| fake_scribble | fake_scribble.py | AI-generated scribble |
| reference | reference.py | Reference-only (no model needed) |

### Low-VRAM Strategy
```
aggressive_lowvram():
  - Move model to CPU
  - Register forward_pre_hooks em cada bloco do UNet
  - Quando bloco é acessado, move o componente correspondente do ControlNet para GPU
  - Após forward, move de volta para CPU
  - Isso permite usar ControlNet mesmo com VRAM limitada
```

## Ideias reutilizáveis para MakaiCode
- **Hook pattern**: forward hooks no pipeline de renderização do MakaiCode podem aplicar efeitos de pós-processamento similares ao que ControlNet faz com UNet hooks
- **Preprocessor pipeline**: os preprocessors do ControlNet (canny, depth, etc.) podem inspirar preprocessors visuais customizados no MakaiCode para gerar mapas de controle de efeitos
- **Union model**: um sistema onde múltiplos sinais de controle são fundidos num único pass de renderização é diretamente aplicável ao MakaiCode
- **VRAM management**: a estratégia de swap CPU↔GPU dos hooks é relevante para MakaiCode com GPU integrada
- **Resize modes**: resize/crop/fill policies são aplicáveis a qualquer pipeline de renderização que precise dimensionar inputs

## O que NÃO se aplica
- ControlNet opera no espaço do PyTorch/SD UNet — não há relação direta com wgpu pipelines
- Os modelos de controle são pesos treinados de ML — MakaiCode não precisa de modelos training
- O A1111 UI/backend (Gradio-based) é irrelevante para MakaiCode
- Modelos ControlNet específicos (T2I-Adapter, ControlNet 1.1 SDXL) não são relevantes para MakaiCode
- OpenPose estimator é um modelo de ML separado — MakaiCode não faz pose estimation, usa inputs diretos
