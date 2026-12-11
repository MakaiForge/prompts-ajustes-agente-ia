# Guia de Negative Prompts para IA

## Objetivo
Guia de como usar negative prompts para melhorar a qualidade das imagens geradas por Stable Diffusion, incluindo listas de negative prompts recomendadas, técnicas de weighting e exemplos para diferentes estilos.

## Conceitos-chave
- Negative prompt: texto que diz ao modelo o que NÃO desenhar na imagem
- Resolução de conflitos: modelo recebe prompt positivo e negativo simultaneamente; o negativo guia a exclusão
- Weighting: `(texto:1.5)` aumenta a importância; `(texto:0.5)` diminui; valores típicos 0.5-2.0
- Universal negative list: lista padrão de defeitos que todo prompt negativo deve conter
- SDXL negative prompt difere do SD 1.5 devido ao training data e model capacity
- Prompt scheduling: negative prompts podem mudar ao longo do denoising (com schedulers específicos)
- CFG (Classifier Free Guidance): escala que controla força do prompt; CFG alto = mais adesão ao prompt; muito alto = artifacts
- Common artifacts incluem: deformed hands, extra fingers, blurry eyes, watermark, texto

## Como funciona
1. Entenda que negative prompts não adicionam coisas ausentes — apenas removem coisas presentes
2. Universal list para SD 1.5 (recomendado para todo prompt):
   - quality bad, lowres, bad anatomy, bad hands, extra digits, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry, deformed, distorted, disfigured, mutation, mutated, ugly, duplicate, morbid, mutilated, poorly drawn face, poorly drawn hands, extra limbs, missing limbs, extra arms, extra legs, fused fingers, too many fingers, long neck, bad proportions, gross proportions, cloned face, mutation, defect
3. Para SDXL, use a lista adaptada: bad, worst quality, lowres, normal quality, low quality, jpeg artifacts, bad hands, bad anatomy, deformed, extra limbs, poorly drawn face, mutation, mutilated, extra fingers, missing fingers, extra arms, extra legs, fused fingers, too many fingers, poorly drawn hands, missing hands, missing limbs, extra limbs, bad proportions, cloned face, deformed, deformed face, mutation, disfigured
4. Use weighting para enfatizar defeitos específicos: `(extra digits:1.5)`
5. Adapte negative prompts ao estilo do prompt positivo (anime vs realista vs 3D)
6. Monitore resultados e ajuste o negative prompt conforme necessário
7. Não exagere no negative prompt — muito weight causa artifacts invertidos (opuestos ao desejado)

## Ideias reutilizáveis para MakaiCode
- Negative constraint as exclusion pass — similar a render passes que excluem certos features no MakaiCode
- Weighting system as priority system — paralelo a prioridades de passes no MakaiCode effect graph
- Universal defect list — similar a "always exclude" rules em linters ou validadores de assets
- CFG scaling as intensity control — conceito de controle de intensidade em pipelines do MakaiCode
- Artifact avoidance patterns — aplicável à geração de texturas sem artifacts no MakaiCode renderer

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao training de modelos ou fine-tuning de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de shader effects (xray, bloom, etc.)