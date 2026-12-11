# Illustrious Realism by klaabu v1.0 + VAE

## Objetivo
Modelo checkpoint SDXL focado em realismo cinematográfico com detalhes de personagem, fine-tuned sobre o framework Illustrious. Ideal para retratos de alta fidelidade com controle facial e corpóreo refinado.

## Conceitos-chave
- Fine-tune sobre Illustrious XL base
- Cinematic fine-tuned — foca em clareza dinâmica de iluminação
- Texture depth — detalhes de textura de pele e materiais
- Nuanced facial/body features — controle refinado de feições faciais e proporções corporais
- VAE baked-in (v1.0 com VAE integrada)
- Native resolution: 832×1216 a 1536×2048 — funciona bem em portrait e full-body
- Prompting style: Illustrious-style (linguagem natural + tags) — NÃO usa scoring system Pony
- Sampler: DPM++ SDE Karras (local) ou DPM++ 2M Karras (cloud)
- CFG: 3-4.5 (local) ou 5-6.5 (cloud)
- Steps: 20-35
- Clip Skip: 1
- 78K downloads, 4.6M gerações no Civitai
- Overwhelmingly Positive (7805 reviews)
- Compatible com LoRAs SDXL, Illustrious variants, e Pony LoRAs
- Licença: Illustrious License (Freedev)

## Como funciona
1. Baixe o checkpoint do Civitai (6.46 GB fp16 safetensors)
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompting Illustrious-style (natural language + tags, NÃO score tags):
   - `masterpiece, best quality, ultra-detailed, realistic skin, intricate details, highres`
   - Personagem e cenário em linguagem natural
5. Negative prompt:
   - `low quality, worst quality, blurry, (deformed:1.3), extra fingers, cartoon, 3d, anime, bad anatomy`
6. CFG 3-4.5, Steps 25-35, Sampler DPM++ SDE Karras
7. Resolução portrait: 832×1216, full-body: 1536×2048
8. Funciona com LoRAs de personagem, estilo e roupas
9. VAE já embutida — não precisa carregar VAE separada para gerar em local
10. Para cloud/API: precisa de `sdxl_vae.safetensor` separada

## Ideias reutilizáveis para MakaiCode
- Cinematic fine-tune como pipeline de estilo no MakaiCode
- VAE baked-in as integrated quality module — VAE integrada como módulo de qualidade no MakaiCode
- Nuanced facial control como feature de detalhe local no MakaiCode renderer
- Texture depth como pass de detalhamento — similar a passes de textura no MakaiCode
- Native resolution range como opções de output — MakaiCode pode ter presets de resolução similares
- Illustrious-style prompting = natural language config — input em linguagem natural para config no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao training de LoRAs (é um checkpoint pronto)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine