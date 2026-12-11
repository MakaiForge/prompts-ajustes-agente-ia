# iLustMix v11.1

## Objetivo
Checkpoint merge baseado em Illustrious, focado em resultados semi-realistas com ótima qualidade de mãos, corpos e olhos. Usa ADetailer integrado para rostos perfeitos.

## Conceitos-chave
- Base: Illustrious framework
- Merge/checkpoint — combina configurações de Illustrious refinadas
- Semi-realistic results — equilíbrio entre realismo e anime
- Exceptional hand rendering — mãos detalhadas sem poses estranhas
- Beautiful body proportions — proporções corporais bem calibradas
- Perfect eyes — qualidade superior em olhos
- ADetailer integrated (face_yolov8s) — refino facial automático
- Euler a sampler, 25 steps, low CFG
- Quality tags: masterpiece, best quality, amazing quality, very aesthetic, detailed eyes
- 136K downloads, 156K likes no Civitai
- Versions: v1 through v11.1 (v11.1 is the latest)
- By creator Aru

## Como funciona
1. Baixe o checkpoint do Civitai ou Tensor.Art (6.62 GB fp16 safetensors)
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Configure sampler: Euler a, Steps 25, CFG baixo
4. Qualidade tags recomendadas: `masterpiece, best quality, amazing quality, very aesthetic, detailed eyes, perfect eyes, realistic eyes`
5. ADetailer com face_yolov8s para rostos perfeitos (integrado)
6. Resolução: 1024×1024 nativo, Hires Fix para mais
7. Funciona bem com LoRAs de personagem e estilo
8. Prompting em linguagem natural com tags de qualidade
9. Ideal para personagens anime com toque semi-realista
10. Menos "anime flat shading" que modelos puramente anime

## Ideias reutilizáveis para MakaiCode
- ADetailer as auto post-process pass — refino automático no MakaiCode renderer
- Semi-realistic results como preset de estilo no MakaiCode
- Hand quality as geometry detail pass — detalhes de geometria no MakaiCode
- Quality tags as modular quality system — tags de qualidade como presets no MakaiCode
- Euler a + low CFG as fast workflow — workflow rápido e eficiente no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao compilador de shaders
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine