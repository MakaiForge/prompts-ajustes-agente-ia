# Big Lust v16

## Objetivo
Modelo checkpoint SDXL focado em NSFW realista, resultado do merge entre two grandes modelos (bigASP + LUSTIFY). É o checkpoint dedicado mais popular para geração de imagens NSFW realistas em SDXL.

## Conceitos-chave
- Checkpoint NSFW dedicado: treinado especificamente para conteúdo adulto explícito
- Merge checkpoint: combina as forças de bigASP (realismo) e LUSTIFY (treinamento NSFW explícito)
- base model SDXL 1.0: arquitetura de 6.46 GB em fp16 safetensors
- 83K downloads, 481K gerações no Civitai
- Overwhelmingly Positive reviews na plataforma
- Resolução nativa SDXL: 1024×1024, pode usar Hires Fix para resoluções maiores
- Prompting: funciona bem com prompts em linguagem natural e tags Danbooru
- Configurações recomendadas: CFG 5-7, Steps 25-35, Sampler DPM++ 2M Karras
- VAE embutida: já tem VAE integrada, não precisa carregar externa
- Aplicações: pornografia realista, nudes, cenas explícitas, personagens NSFW

## Como funciona
1. Baixe o checkpoint do Civitai (6.46 GB fp16 safetensors) ou via API
2. Coloque em `models/checkpoints/` dentro do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Use prompting realista + tags NSFW:
   - Positivo: `masterpiece, best quality, ultra-detailed, realistic skin, 1girl, [descrição da cena]`
   - Negativo: `low quality, worst quality, blurry, deformed, extra fingers, cartoon, 3d, anime`
5. Configure CFG scale 5-7 (SDXL precisa de CFG menor que SD 1.5)
6. Steps 25-35 com DPM++ 2M Karras
7. Gere em 1024×1024 e use Hires Fix 1.5x se necessário
8. Para resultados NSFW mais explícitos, adicione termos diretamente no prompt
9. Combine com LoRAs NSFW do Civitai para estilos específicos
10. O modelo não é Pony — usa prompting diferente do SD 1.5/Pony

## Ideias reutilizáveis para MakaiCode
- NSFW checkpoint como asset especializado — similar a como o MakaiCode tem efeitos especializados para diferentes tipos de output
- Merge concept como composição de módulos no MakaiCode — pegar o melhor de dois modelos e combinar
- VAE embutida como módulo integrado — similar a VAE como parte do pipeline de assets no MakaiCode
- Hires Fix as multi-pass rendering — upscale multi-pass similar ao MakaiCode renderer multi-pass
- Config presets (CFG, steps, sampler) como preset de renderização no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao training de LoRAs (é um checkpoint pronto)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine