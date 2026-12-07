# PuLID Workflow

## Objetivo
Guia de workflow para usar PuLID — método de customização de identidade rápida via contrastive alignment — para gerar imagens com o rosto consistente de uma foto de referência, especialmente com modelos FLUX.

## Conceitos-chave
- PuLID v1: método original de customização de ID via contrastive alignment
- PuLID-FLUX: versão para FLUX, roda em GPUs com 12-16GB VRAM (consumer grade)
- PuLID-v1.1: versão atualizada com modelos melhorados
- Contrastive alignment: técnica que alinha o embedding de ID com o espaço de geração
- Pure / Tuning-free: não altera o modelo base — funciona out-of-the-box
- Single image: uma foto de referência para preservar a identidade
- Eva CLIP: text encoder de visão que extrai embeddings faciais
- ByteDance: desenvolvido pela equipe da ByteDance
- Gradio demo local: interface gráfica para testar PuLID sem escrever código
- DreamO: framework unificado que combina ID + IP + Try-On + style (derivação do PuLID)
- NeurIPS 2024: paper aceito na conferência NeurIPS 2024
- 16GB GPU minimum para PuLID-FLUX local (acessível para uso consumer)
- Compatible with ControlNet: combine com ControlNet para controle adicional de pose

## Como funciona
1. Forneça uma foto de referência do rosto (frontal, boa iluminação)
2. Escolha o método:
   - PuLID-FLUX (recomendado para FLUX em GPU consumer)
   - PuLID SDXL (para modelos SDXL)
   - Gradio demo local (sem código, interface gráfica)
   - Script Python (para automação/produção)
3. Configure a strength do ID (0.3-1.0, comece com 0.5)
4. Escreva o prompt descrevendo a cena/pose desejada
5. Gere a imagem — o rosto será consistente com a foto de referência
6. Para FLUX em 12-16GB GPU:
   - Use o app_flux.py ou app_v1_1.py
   - Configure VRAM budget adequadamente
   - Use FP8 inference se disponível para acelerar
7. Se o rosto não corresponder bem:
   - Aumente o strength (0.6 → 0.8 → 1.0)
   - Use melhor qualidade na foto de referência
   - Verifique a resolução da foto de referência (mais alta = melhor)
8. Se o resultado estiver muito rígido, reduza o strength e combine com interpolação suave
9. Combine com ControlNet para controle total de pose + identidade
10. Para DreamO (múltiplos tasks em um pipeline): configure o framework unificado
11. Salve workflows com a configuração de PuLID para reutilizar

## Ideias reutilizáveis para MakaiCode
- Contrastive alignment as asset matching — matching de assets no MakaiCode renderer
- Fast/lightning as LOD preview — preview rápido em qualidade reduzida no MakaiCode
- ID strength as blending factor — fator de mistura no MakaiCode blend system
- Single reference image as primary texture — textura principal no MakaiCode
- DreamO as multi-task pipeline — pipeline de múltiplos tasks no MakaiCode renderer
- 16GB GPU consumer target como target de hardware mínimo no MakaiCode
- Contrastive alignment as quality metric — métrica de qualidade de matching no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine