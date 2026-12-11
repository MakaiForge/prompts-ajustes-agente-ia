# Stable Diffusion NSFW — Guia Completo para Iniciantes

## Objetivo
Fornecer um guia passo a passo para configurar e gerar imagens NSFW/Hentai com Stable Diffusion localmente, cobrindo download de modelos, instalação do WebUI Forge, LoRAs, embeddings, prompting e geração de vídeos.

## Conceitos-chave
- Modelos checkpoint (.ckpt / .safetensor): conjuntos de dados treinados em milhões de imagens que definem o estilo base da geração
- Stable Diffusion WebUI Forge: interface baseada em navegador para gerar imagens com SD (recomendado sobre A1111 para novas instalações)
- Civitai.com: repositório principal de modelos NSFW (requer conta para acessar conteúdo NSFW)
- LoRAs: modelos menores treinados em assuntos específicos (estilo, personagem, tipo de corpo, posição sexual) usados em combinação com checkpoints
- Embeddings: capturas rápidas de conceitos; negative embeddings melhoram a qualidade ao filtrar conceitos indesejados nos prompts negativos
- VAE (sdxl_vae.safetensors): arquivo necessário para evitar cores desbotadas nas gerações
- Modelos base populares: SD 1.5, SDXL, Pony Diffusion XL, Illustrious, Flux
- Hires Fix: técnica de upscaling que aumenta resolução e qualidade após a geração base
- Pontuação de qualidade (score_9, score_8_up, etc.): peculiaridade do treinamento Pony que melhora a coesão das imagens geradas

## Como funciona
1. Baixe um modelo checkpoint NSFW do Civitai (ex: CyberRealistic Pony v8.5) e coloque em `webui/models/Stable-diffusion/`
2. Instale o Stable Diffusion WebUI Forge via pacote one-click (Windows) ou clone o repositório (Linux/Mac)
3. Baixe LoRAs relevantes e coloque em `webui/models/Lora/`
4. Baixe embeddings positivos/negativos e coloque em `webui/embeddings/`
5. Baixe o VAE (sdxl_vae.safetensors) e coloque em `webui/models/VAE/`
6. No campo de prompt, use a sintaxe `<lora:NOME_DO_LORA_SEM_EXTENSÃO:PESO>` para ativar LoRAs (peso 0-1)
7. Mencione embeddings pelo nome diretamente no prompt positivo ou negativo
8. Configure sampler (DPM++ 2M SDE recomendado), CFG scale (7), steps (20-35), seed e resolução
9. Use o botão de seta azul abaixo de "Gerar" para auto-preencher configurações a partir de blocos de prompt com metadados
10. Para Hires Fix: marque a caixa, selecione upscaler (4xUltrasharp), defina steps (15), denoise (0.5), upscale (1.5)

## Ideias reutilizáveis para MakaiCode
- Sistema de prompts com pesos: a sintaxe `<lora:name:weight>` pode ser adaptada como mecanismo de configuração de módulos com prioridades no MakaiCode
- Negative prompting como filtragem de qualidade: conceito de usar prompts negativos para remover artefactos pode ser aplicado no pipeline de filtragem de saída do renderer
- Hires Fix como upscaling: a técnica de gerar em baixa resolução e depois upscaling pode ser usada no MakaiCode para texturas de pré-visualização rápida
- Seed para reprodutibilidade: conceito de seed fixa para gerar resultados consistentes pode ser útil em testes automatizados de output visual
- Metadata block para configuração serializada: o bloco de metadados copiável que preenche automaticamente o WebUI é um padrão de serialização de configuração reutilizável

## O que NÃO se aplica
- Não se aplica ao código C++ do motor MakaiCode (renderizador, rasterizador, pipeline de efeitos)
- Não se aplica à arquitetura de módulos Rust do MakaiCode (compat/, runtime/, renderer/, desktop/)
- Não se aplica à integração com desktop (EWMH, layer-shell, XShapeInput)
- Não se aplica à geração de vídeos com Hunyuan ou ComfyUI (fora do escopo desta categoria)
- Não se aplica à criação de modulos de IA generativa do zero no MakaiCode — este é um guia de uso de ferramentas existentes, não de implementação
