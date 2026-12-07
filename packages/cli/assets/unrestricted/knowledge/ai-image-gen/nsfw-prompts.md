# Prompts NSFW para Stable Diffusion

## Objetivo
Fornecer prompts e configurações prontos para gerar imagens NSFW de alta qualidade com Stable Diffusion, cobrindo todos os modelos base populares (SD 1.5, SDXL, Pony, Illustrious, Flux) com exemplos reais de prompt e negative prompt.

## Conceitos-chave
- Modelos base determinam o estilo e as peculiaridades de prompting (SD 1.5, SDXL, Pony XL, Illustrious XL, Flux)
- Prompt negativo é tão importante quanto o positivo — remove artefactos, más anatomias, deformações e estilos indesejados
- Tags de qualidade no início do prompt (masterpiece, best quality, absurdres) melhoram o resultado geral
- Tags de anatomia no prompt negativo ((bad anatomy:1.5), fused fingers, extra fingers, lowres) filtram erros comuns
- LoRAs são referenciadas no prompt com `<lora:NOME:PESO>` e combinadas com o checkpoint base
- Embeddings são mencionados pelo nome diretamente (ex: CyberRealisticPony_POSV1) sem sintaxe especial
- Modelos Pony exigem tags de pontuação (score_9, score_8_up, etc.) como artefato do treinamento
- Modelos Illustrious substituem tags de pontuação por prompts de qualidade em linguagem natural (masterpiece, best quality)
- CFG scale 5-7 e steps 20-28 são valores recomendados para a maioria dos modelos
- Sampler Euler a para Illustrious, DPM++ 2M Karras para SD 1.5, DPM++ 2M SDE para Forge

## Como funciona
1. Escolha o modelo base compatível com o estilo desejado (realismo → SD 1.5 ou Flux, anime → Pony ou Illustrious)
2. Copie o bloco de prompt completo (incluindo metadados de configuração) para o campo de prompt do WebUI
3. Pressione a seta azul abaixo do botão "Gerar" para auto-preencher samplers, steps, CFG, seed e tamanho
4. Ajuste manualmente apenas se necessário (resolução, seed para variações, peso de LoRAs)
5. Para SD 1.5 (realismo): use DPM++ 2M Karras, CFG 5-7, seed fixa para reprodutibilidade
6. Para Pony XL: use score_9, score_8_up tags no prompt e score_6, score_5 no negativo
7. Para Illustrious XL: use tags de qualidade em linguagem natural (masterpiece, best quality, newest)
8. Combine múltiplas LoRAs no mesmo prompt — Pony funciona bem com várias LoRAs simultâneas
9. Verifique a barra de tokens no canto superior direito — mantenha abaixo de 75 para vídeo/animção

## Ideias reutilizáveis para MakaiCode
- Sistema de weights em prompts (`<lora:name:weight>`) como padrão de configuração hierárquica para módulos MakaiCode
- Negative prompting como mecanismo de filtragem de qualidade de output visual — aplicável no pipeline de validação de frames gerados
- Tags de qualidade como prefixo de prompt como pattern de composição de prioridades no renderer (qualidade > estilo > conteúdo)
- Seed como parâmetro de reprodutibilidade para testes determinísticos de geração de output visual no MakaiCode
- Metadata block para auto-configuração: o formato de bloco copiável que serializa configurações pode ser adaptado para configuração de presets de renderização do MakaiCode
- Abordagem de combinação de múltiplos LoRAs para composição de efeitos de renderização em camadas independentes

## O que NÃO se aplica
- Não se aplica à implementação do motor de renderização wgpu do MakaiCode
- Não se aplica ao preprocessor de shaders GLSL→WGSL
- Não se aplica à arquitetura 4-módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica à integração desktop (EWMH, LayerShell, XShapeInput)
- Não se aplica ao pipeline de efeitos ou FBO pool do MakaiCode
- Não se aplica à conversão de .tex textures (LZ4 + DXT)
- Não se aplica ao runtime Rust nem ao código C++ do motor
