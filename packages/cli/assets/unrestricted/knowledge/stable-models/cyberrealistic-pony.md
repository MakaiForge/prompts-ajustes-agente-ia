# CyberRealistic Pony v18.0 CoreShift

## Objetivo
Modelo SDXL baseado em Pony Diffusion XL que combina a compliance de prompts do Pony com o realismo fotográfico do CyberRealistic. Ideal para personagens hiper-realistas em cenários anime, mantendo consistência corporal e facial.

## Conceitos-chave
- Base Pony V6 XL — herda a excelente compliance de prompts do Pony Diffusion V6
- CyberRealistic ecosystem — adiciona texturas de pele fotorrealistas e iluminação cinematográfica
- v18.0 CoreShift — versão mais recente com light dispersion aprimorada e pose coherence melhorada
- Anatomical coherence — gera poses complexas sem deformações de membros
- Skin textures realistas — granulosidade de pele poros, imperfeições naturais
- Custom baked VAE — VAE integrada para qualidade otimizada
- Tags: women realistic, cute man, pony xl, photorealistic, cyberrealistic
- Prompt híbrido: usa tanto score tags quanto linguagem natural
- Configurações: CFG 5, Steps 30+, Resolução 896×1152 ou 832×1216
- Sampler: DPM++ SDE Karras / DPM++ 2M Karras / Euler a
- Adetailer integrado: face_yolov9c.pt para refino facial automático
- 32K downloads, 754K gerações no Civitai
- Overwhelmingly Positive reviews (1105 reviews)

## Como funciona
1. Baixe o checkpoint do Civitai (6.46 GB fp16 safetensors)
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Carregue o checkpoint no workflow ou na interface
4. Estruture prompt híbrido:
   - Prefixo de qualidade: `score_9, score_8_up, score_7_up, (SUBJECT),`
   - Descrição da cena em linguagem natural
   - Tags de estilo e iluminação
5. Negative prompt com scores baixos:
   - `score_6, score_5, score_4, (worst quality:1.2), (low quality:1.2), bad anatomy, bad hands, extra fingers`
6. Configure parâmetros: CFG 5, Steps 30+, Sampler DPM++ 2M Karras, Clip Skip 2
7. Use ADetailer (face_yolov9c.pt) para refino facial automático (opcional)
8. Para personagens masculinos: remove normal pony tags, use apenas `(SUBJECT)`
9. Combine com LoRAs de personagem para consistência de identidade
10. O modelo responde bem a prompts de ação e interação física

## Ideias reutilizáveis para MakaiCode
- Hybrid prompting (score tags + natural language) como input dual no MakaiCode
- Anatomical coherence como constraint de geometria no MakaiCode renderer
- Adetailer as post-process pass — refino automático como passo no MakaiCode pipeline
- Light dispersion refinement como shader de iluminação avançado no MakaiCode
- Custom VAE baked in como módulo de qualidade integrado no MakaiCode
- Config presets para personagens (CFG, steps, sampler) — similar a presets de render no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao training de LoRAs (é um checkpoint pronto)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine