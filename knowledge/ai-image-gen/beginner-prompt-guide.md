# Guia de Prompt para Iniciantes (Stable Diffusion)

## Objetivo
Guia introdutório para quem está começando a gerar imagens com Stable Diffusion, cobrindo os conceitos básicos de prompting, parâmetros de geração e dicas práticas para resultados rápidos.

## Conceitos-chave
- Prompt: descrição textual do que a imagem deve conter — geralmente em inglês
- Negative prompt: descrição do que NÃO deve aparecer na imagem
- Steps: número de iterações de denoising (20-50 para boa qualidade, 35-55 para alta qualidade)
- CFG Scale (Classifier Free Guidance): quão fiel o modelo deve ser ao prompt (7-12 é típico)
- Seed: número que determina o ruído inicial — mesma seed = mesma imagem
- Resolution: tamanho da imagem gerada — modelos treinados em 512×512 (SD 1.5), 1024×1024 (SDXL)
- Sampler: algoritmo de denoising (DPM++ 2M Karras é recomendado para iniciantes)
- Upscaler: ferramenta que aumenta resolução da imagem gerada (RealESRGAN)
- Batch size: quantas imagens gerar de uma vez (consome mais VRAM)
- Composition: organização dos elementos visuais na imagem
- Lighting: descrição da iluminação (studio lighting, natural light, dramatic lighting)
- Style modifiers: palavras que mudam o estilo artístico (oil painting, anime, photorealistic)

## Como funciona
1. Escolha o modelo base (SD 1.5 para anime, SDXL para realismo, Pony para anime tags)
2. Escreva um prompt descrevendo o que quer ver:
   - Comece com o sujeito principal (1girl, landscape, character)
   - Adicione descrição do sujeito (hair color, clothing, expression)
   - Adicione cenário e iluminação
   - Adicione estilo artístico
3. Escreva um negative prompt com defeitos comuns:
   - bad anatomy, bad hands, extra fingers, blurry, deformed, ugly
4. Configure os parâmetros:
   - Steps: 30 (iniciante), 40-50 (intermediário)
   - CFG Scale: 7 (iniciante), 8-10 (intermediário)
   - Sampler: DPM++ 2M Karras (recomendado)
   - Seed: -1 (aleatório) ou específico para replicar
   - Resolution: 512×512 (SD 1.5), 1024×1024 (SDXL)
5. Gere a imagem e avalie o resultado
6. Ajuste o prompt, negative prompt ou parâmetros conforme necessário
7. Use Hires Fix para aumentar resolução sem redimensionar diretamente
8. Use img2img para variantes de uma imagem-base

## Ideias reutilizáveis para MakaiCode
- Step count as render quality setting — similar aos níveis de qualidade de renderização no MakaiCode
- CFG as constraint adherence — o MakaiCode pode ter controle similar de quão fiel seguir a config
- Seed for reproducibility — essencial para testes e debugging de pipelines
- Hires Fix as multi-pass rendering — conceito de upscale em múltiplas passadas no MakaiCode
- Negative prompt as exclusion rules — similar a filtros que excluem certos patterns no MakaiCode
- Batch generation as parallel processing — gerar múltiplas variações como parallel render passes

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos ou fine-tuning de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)