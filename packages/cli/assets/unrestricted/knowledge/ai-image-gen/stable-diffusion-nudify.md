# Prompt Nude/Nakadashi no Stable Diffusion com inpaint

## Objetivo
Guia de técnica de nudify (remover roupa em imagens geradas) usando inpainting no Stable Diffusion, onde a roupa da personagem é removida e o modelo preenche com nudez seguindo o resto da anatomia.

## Conceitos-chave
- Inpainting: técnica de regenerar apenas uma área específica da imagem mantendo o resto intacto
- Mask: seleção da área que será regenerada — geralmente a roupa da personagem
- Denoising strength: quanto o modelo vai alterar a área mascarada (0.6-0.9 para nudify)
- Prompt for nudity: prompt que descreve nudez que o modelo deve gerar na área mascarada
- Reference image: imagem original da personagem vestida usada como base para inpainting
- ControlNet: guia que mantém a pose e composição da personagem durante o inpainting
- SD vs SDXL: SD 1.5 geralmente melhor para nude generation que SDXL (SDXL foca em realismo médico)
- Varying denoising strength: ajuste a força de denoisig para cada área (pele vs background)
- Multiple passes: inpaint apenas a roupa primeiro, depois refine a pele e detalhe
- Soft edges on mask: bordas suaves na máscara para transição natural entre área inpaintada e original
- Fixing artifacts: se o resultado tiver artifacts, use um negative prompt específico e tente novamente
- Resolution matters: maior resolução da imagem original = melhor resultado no inpaint

## Como funciona
1. Gere ou carregue uma imagem base com a personagem vestida em pose desejada
2. No modo Inpaint do Automatic1111 ou ComfyUI, carregue a imagem base
3. Pinte a máscara na área da roupa que deseja remover — use pincel suave nas bordas
4. Configure denoising strength: 0.65-0.85 para nudify (0.9+ muito agressivo)
5. Escreva o prompt de nudez que descreve o resultado desejado na área mascarada
6. Adicione negative prompts para evitar artifacts ( deformed, extra limbs, bad anatomy)
7. Opcional: use ControlNet com a imagem original para manter consistência de pose
8. Gere e avalie o resultado
9. Se necessário, faça uma segunda passagem com denoising mais baixo (0.4-0.6) para refinar
10. Salve o resultado ou use img2img para ajustes finos adicionais

## Ideias reutilizáveis para MakaiCode
- Inpainting as localized shader effect — similar a efeitos que alteram apenas partes da imagem no render pass
- Mask as stencil — o conceito de máscara é diretamente aplicável a stencil operations no MakaiCode renderer
- Denoising strength as effect intensity — similar a controle de intensidade de efeitos no MakaiCode
- ControlNet as scene constraint — manter pose consistente = scene constraints no MakaiCode
- Multi-pass refinment — técnica de aplicar efeitos em múltiplas passadas no MakaiCode renderer
- Soft edges on mask como feathering — conceito de anti-aliasing em máscaras de efeitos

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode como pipeline principal
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex