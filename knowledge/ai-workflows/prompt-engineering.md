# Prompt Engineering for AI Image Generation

## Objetivo
Guia avançado de técnicas de prompt engineering para gerar imagens de alta qualidade com Stable Diffusion, Pony XL, Flux e Illustrious, cobrindo estrutura de prompt, weighting, negativos, e estratégias de refinamento.

## Conceitos-chave
- Prompt structure: qualidade → sujeito → descrição → cenário → estilo → parâmetros
- Prompt weighting: `(palavra:1.5)` aumenta peso, `(palavra:0.5)` diminui peso, padrão é 1.0
- Comma separation: vírgulas agrupam conceitos relacionados — não repita palavras desnecessariamente
- Quality prompt: inicie com tags de qualidade do modelo específico (masterpiece, best quality, etc.)
- Negative prompt: lista de defeitos que o modelo deve evitar (separado do prompt positivo)
- CLIP skip: quantas camadas do CLIP text encoder ignorar (1-2 para SDXL, 2 para SD 1.5)
- Break token: `<break>` força o modelo a separar conceitos independentes no prompt
- Token limit: melhor resultado com prompts curtos e diretos (15-30 tokens ideais para SD 1.5)
- Artist/style reference: mencionar artistas ou estilos que o modelo reconhece
- Composition terms: foreground/background, left/right/center, depth of field, bokeh
- Lighting terms: studio lighting, natural light, dramatic lighting, golden hour, rim light
- Color palette: definir cores dominantes desejadas no prompt
- Camera terms: 35mm, 85mm, wide angle, portrait, macro, bird eye view
- Style modifiers: oil painting, watercolor, anime illustration, photorealistic, 3D render
- Iterative refinement: gerar, avaliar, ajustar prompt, gerar novamente — ciclo de refinamento

## Como funciona
1. Comece com tags de qualidade específicos do modelo:
   - SDXL/Illustrious: `masterpiece, best quality, very aesthetic, absurdres`
   - Pony: `score_9, score_8_up, score_7_up`
   - SD 1.5: `masterpiece, best quality, extremely detailed`
2. Adicione o sujeito principal com descrição detalhada
3. Adicione cenário e iluminação
4. Adicione estilo artístico e termos de composição
5. Adicione tags de qualidade secundárias e detalhes finos
6. Monte o negative prompt com defeitos relevantes
7. Configure parâmetros do modelo (CFG, steps, sampler, seed)
8. Gere e avalie o resultado
9. Refine o prompt iterativamente — ajuste weighting, adicione/remova termos
10. Documente o prompt que funcionou para reutilização futura

## Ideias reutilizáveis para MakaiCode
- Iterative refinement as debug loop — ciclo de teste/ajuste no pipeline do MakaiCode
- Prompt weighting as effect intensity — controle de intensidade de efeitos no MakaiCode
- Quality markers as base render config — configuração mínima de qualidade no MakaiCode
- Token limit as asset limit — quantidade máxima de efeitos/passes no pipe do MakaiCode
- Break token as pipeline barrier — separação de fases no pipeline de renderização
- CLIP skip as detail level — nível de detalhe de entrada no MakaiCode renderer
- Composition terms as scene graph layout — organização espacial no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à lógica de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine