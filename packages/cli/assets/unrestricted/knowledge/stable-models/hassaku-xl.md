# Hassaku XL Illustrious v21 (Fix)

## Objetivo
Modelo SDXL de anime com estilo brilhante e distinto, merge de Illustrious XL V2.2 com correções de bugs e characters adicionais. Focado em anime de alta qualidade com paleta de cores vibrante.

## Conceitos-chave
- Base Illustrious XL V2.2 — fine-tuned na base Illustrious XL
- Merge fix v21 — corrige problemas de versões anteriores e adiciona personagens novos/faltantes
- Anime bright and distinct style — não é realista, é anime com estilo próprio
- Trained on Danbooru — usa tags Danbooru nativamente para controle de personagem
- 1536×1536 native resolution — resolução nativa alta do SDXL
- V-Prediction suporte — algumas variants usam v-pred para melhor qualidade
- Anime character accuracy — mantém consistência de personagens em diferentes poses e roupas
- LoRA compatibilidade — funciona com LoRAs de Illustrious e Pony
- 300K+ gerações no Civitai
- Licença: Fair AI Public License 1.0-SD

## Como funciona
1. Baixe o checkpoint do HuggingFace ou Civitai
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompting híbrido:
   - Natural language para a cena: `A girl sitting in a cafe, afternoon, soft lighting`
   - Tags de personagem: `1girl, long hair, blue eyes, school uniform`
   - Tags de qualidade: `masterpiece, best quality, very aesthetic`
5. CFG scale 5-7 (padrão SDXL)
6. Steps 25-35, Sampler Euler a ou DPM++ 2M Karras
7. Resolução 1024×1024 ou 1536×1536 para melhor qualidade
8. Para personagens específicos, use Danbooru-style tags ou LoRAs de personagem
9. Hires Fix 1.5-2.0x com R-ESRGAN 4x+ Anime6B para resolução extra
10. Funciona tanto no Forge quanto no ComfyUI

## Ideias reutilizáveis para MakaiCode
- Bright anime style as preset estilístico no MakaiCode — como preset de estilo no pipeline
- V2.x iterative fixes as versioned assets — versionamento de assets no MakaiCode
- Danbooru native tags como DSL de personagem — similar a DSLs para configuração no MakaiCode
- LoRA composability — compatibilidade com LoRAs como composição de módulos no MakaiCode
- 1536×1536 native resolution como qualidade máxima de output no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao training de LoRAs (é um checkpoint pronto)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine