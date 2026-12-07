# Illustrious XL v10 (Illustrious XL 1.0)

## Objetivo
A versão original do modelo Illustrious XL, checkpoint base SDXL para geração de anime de alta qualidade com resolução nativa de 1536×1536 e suporte a aspectos não-standard sem duplicação de sujeito.

## Conceitos-chave
- OnomaAI Research — criador do Illustrious XL
- SDXL 1.0 architecture base
- Native 1536×1536 resolution — resolução nativa máxima do SDXL
- Non-standard aspect ratios: 1248×1824 e outros sem subject duplication ou composition breaking
- Zero aesthetic bias — modelo deliberadamente não tuned para nenhum aesthetic específico
- "Zero point" for customization — serve como canvas limpo para LoRAs e checkpoints customizados
- High concept separation — LoRAs treinadas em ILXL têm melhor separação conceitual
- Clean training foundation — não tem aesthetic bias que interfere em fine-tuning
- 300K+ downloads no Civitai
- LoRA ecosystem grande — milhares de LoRAs usam ILXL como parent model
- Compatible com ComfyUI (nodes oficiais), Automatic1111, Forge, Draw Things

## Como funciona
1. Baixe o checkpoint do HuggingFace ou Civitai
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompting híbrido (natural language + Danbooru tags):
   - `A girl in a white dress, standing in a field of sunflowers, golden hour lighting, soft bokeh`
   - `1girl, white dress, sunflowers, golden hour, bokeh, intricate details, masterpiece`
5. CFG scale 5-8 (padrão SDXL)
6. Steps 25-35
7. Sampler: Euler a ou DPM++ 2M Karras
8. Resolução 1024×1024 para resultados rápidos, 1536×1536 para qualidade nativa
9. Hires Fix: upscale 1.5-2.0 com R-ESRGAN 4x+ Anime6B
10. Para LoRA training: use a v2.0 STABLE (mais previsível e validada pela comunidade)
11. Para geração one-shot de alta qualidade: use a v3.5 VPred

## Ideias reutilizáveis para MakaiCode
- Zero aesthetic bias as base config — modelo "neutro" como config base no MakaiCode
- Concept separation for LoRAs — modularidade de assets no MakaiCode
- Non-standard aspect ratio support como flexível output config no MakaiCode
- Zero point for customization como base para extensões — MakaiCode pode ter plugins base limpos
- Native 1536×1536 como qualidade máxima de preview no MakaiCode
- V-Pred vs Epsilon prediction como qualidade/tempo tradeoff — similar a quality settings no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao training de modelos de IA fora do contexto de fine-tuning
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine