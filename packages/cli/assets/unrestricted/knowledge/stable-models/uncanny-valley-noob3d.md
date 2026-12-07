# Uncanny Valley Noob 3d V3

## Objetivo
Variante 3D do NoobAI com estilo anime-toon/3DCG aprimorada para baixa luz e melhor iluminação. Parte do ecossistema NoobAI, focado em personagens 3D estilizados.

## Conceitos-chave
- Base: NoobAI v3 (EPS prediction variant)
- 3D art style — personagens com visual 3D/3DCG, não 2D flat anime
- Improved low-light depiction — melhor iluminação em cenas escuras
- EPS model — variantes de predição Epsilon (mais compatível com samplers padrão)
- Sampler: Euler A, Steps 10-25, CFG 1 (muito baixo)
- Positive: `masterpiece, best quality, amazing quality, very aesthetic, absurdres`
- Negative: none (v-pred) ou padrão EPS
- Base chain: Illustrious XL → Laxhar/noobai-XL-0.5 → ... → noobai-XL-1.0 → this model
- 3B params, F16 tensor type
- 100 stars, 5.6K uses no Tungsten
- Anime + 3D CG + Toon style

## Como funciona
1. Baixe o checkpoint do Civitai/Tensor.Art
2. Coloque em `models/checkpoints/` do ComfyUI ou Forge
3. Use **Euler A** sampler
4. Steps 10-25 (menos steps que modelos normais)
5. CFG scale: **1** (extremamente baixo — típico para este modelo)
6. Positive prompt: `masterpiece, best quality, amazing quality, very aesthetic, absurdres, 3d character, [cena]`
7. Resolução: total area 1024×1024
8. Para low-light scenes: adicione iluminação no prompt (cinematic, neon, rim light, etc.)
9. Funciona bem para personagens 3D/rendered-style
10. Menos detalhado que v-pred variant, mas mais estável

## Ideias reutilizáveis para MakaiCode
- 3D style as render style preset — preset de estilo 3D no MakaiCode renderer
- Low CFG as minimalist rendering — render mínimo de parâmetros no MakaiCode
- Low-light improvement as lighting pass — aprimoramento de iluminação no MakaiCode
- EPS prediction as stable default — modo padrão estável no MakaiCode
- 10-step workflow as fast preview — preview rápido no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao compilador de shaders
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine