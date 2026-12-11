# Modelos NSFW de Stable Diffusion

## Objetivo
Catalogar e descrever os melhores modelos NSFW de Stable Diffusion organizados por modelo base, com classificações de popularidade, pontos fortes e recomendações de uso para geração de imagens realistas e anime/hentai.

## Conceitos-chave
- Modelo base (Checkpoint): o modelo fundamental treinado em um dataset massivo (SD 1.5, SDXL, Pony XL, Illustrious, Flux)
- Fine-tune: modelo treinado em cima de um modelo base com dataset específico (ex: CyberRealistic fine-tuned de Pony XL)
- Merge/Mix: combinação de dois ou mais modelos fundidos (ex: NTR Mix = Illustrious + NoobAI)
- Modelos SD 1.5: a geração original, maior variedade de LoRAs, versátil para realismo e anime, mas visualmente datado
- SDXL: resolução dobrada (1024×1024 vs 512×512), melhor realismo e detalhes que SD 1.5
- Pony Diffusion XL: treinado para furry, mas excelente para anime e humanos estilizados; alta coesão e precisão de prompt; requer tags de pontuação
- Illustrious XL: da Onoma Research, destaca-se em anime de alta qualidade; usa prompt de qualidade natural em vez de tags
- Flux: da Black Forest Labs (ex-membros StabilityAI), excelente em realismo; arquitetura diferente (flow matching vs noise prediction)
- Civitai.com: plataforma com classificações, downloads, discussões e exemplos de geração para cada modelo
- SDXL-VAE: VAE separado necessário para SDXL para evitar cores desbotadas

## Como funciona
1. Inscreva-se no Civitai.com e acesse a aba de modelos NSFW (desmarque "Desfocar conteúdo maduro")
2. Para realismo: use CyberRealistic (Pony XL) ou ChilloutMix (SD 1.5)
3. Para anime/hentai: use NTR Mix (Illustrious XL + NoobAI merge) ou Pony Diffusion XL com LoRAs
4. Para uso geral com qualidade: Perfect World (SD 1.5) — equilíbrio entre realismo e anime, recomendado como primeiro modelo
5. Para ultra-realismo: Flux ou Realistic Vision (SD 1.5)
6. Baixe o checkpoint (.safetensor recomendado) e coloque em `stable-diffusion-webui/models/Stable-diffusion/`
7. Clique no botão "Checkpoint" no topo do WebUI para alternar entre modelos
8. Clique em "Atualizar" após adicionar novos modelos
9. Cada modelo tem suas próprias LoRAs compatíveis — verifique a página do modelo no Civitai para recomendações
10. Modelos Pony funcionam melhor com LoRAs específicas de Pony

## Ideias reutilizáveis para MakaiCode
- Classificação de modelos por categoria (realismo, anime, misto) adaptável como sistema de perfis de qualidade no MakaiCode
- Conceito de fine-tuning como especialização: assim como um modelo é treinado em cima de um base, o MakaiCode poderia ter pipelines de pós-processamento especializados em cima de um renderer base
- Merge/Mix de modelos como pattern de composição de render passes no MakaiCode (combinar outputs de diferentes passes)
- VAE como módulo separado de correção de cor: conceito similar a um pass de correção de cor/tone mapping no pipeline do MakaiCode
- Tags de compatibilidade entre modelos e LoRAs como sistema de verificação de compatibilidade de módulos no MakaiCode
- Popularidade como signal de qualidade: uso de métricas comunitárias para selecionar ferramentas/pipelines no MakaiCode

## O que NÃO se aplica
- Não se aplica à implementação do renderer wgpu do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell)
- Não se aplica ao pipeline de efeitos ou particle systems do MakaiCode
- Não se aplica à conversão de texturas .tex
- Não se aplica ao treinamento de modelos de IA — é um guia de uso de modelos existentes