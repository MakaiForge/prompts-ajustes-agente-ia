# Illustrious XL v20 (Illustrious XL 2.0)

## Objetivo
Versão melhorada do Illustrious XL, com refinamentos em qualidade de geração e compatibilidade com LoRAs e fine-tunes da comunidade. A versão mais utilizada na maioria dos workflows de anime SDXL.

## Conceitos-chave
- Evolução do Illustrious XL 1.0 com melhorias de qualidade
- Intentionally NOT tuned for any specific aesthetic — mantém canvas limpo para customization
- Cosine annealing scheduler — estabilidade de treino melhorada
- Extensive community validation — amplamente testado pela comunidade Civitai
- LoRA parent model favorito — milhares de LoRAs usam ILXL 2.0 como base
- Clean training foundation sem aesthetic bias que bleed em LoRAs combinadas
- 1536×1536 native resolution — resolução nativa máxima do SDXL
- V-Prediction e Epsilon prediction variants disponíveis
- Community consensus v2.0 STABLE = mais estável e previsível para LoRA training
- v3.5 VPred = melhor qualidade de output one-shot
- Compatible com ComfyUI, Automatic1111, Forge, Draw Things

## Como funciona
1. Baixe o checkpoint do HuggingFace ou Civitai
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompting híbrido:
   - Natural language para a cena
   - Danbooru tags para personagem e detalhes
5. CFG scale 5-8
6. Steps 25-35
7. Sampler: Euler a ou DPM++ 2M Karras
8. Resolução 1024×1024 para preview, 1536×1536 para output final
9. Hires Fix com R-ESRGAN 4x+ Anime6B
10. Para LoRA training: use a v2.0 STABLE como base
11. Para output máximo de qualidade: use a v3.5 VPred
12. Combina bem com LoRAs de personagem, estilo, e roupas da comunidade

## Ideias reutilizáveis para MakaiCode
- Community validated base — similar a usar assets testados pela comunidade no MakaiCode
- Cosine annealing as quality optimization — similar a scheduling de qualidade no MakaiCode renderer
- LoRA parent as plugin host — sistema de plugins que suporta extensões no MakaiCode
- Aesthetic clean canvas — base neutra para personalização no MakaiCode
- V-Pred/Epsilon tradeoff como qualidade/tempo presetable no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine