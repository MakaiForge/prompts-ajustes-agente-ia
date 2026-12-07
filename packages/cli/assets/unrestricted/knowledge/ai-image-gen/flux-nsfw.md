# Guia NSFW para FLUX

## Objetivo
Guia para usar o modelo FLUX (base e NSFW variants) na geração de imagens NSFW, incluindo dicas específicas para o modelo FLUX 1.1 Pro e FLUX Dev, além de prompts que funcionam com a arquitetura diferente do FLUX em comparação com Stable Diffusion.

## Conceitos-chave
- FLUX: modelo de geração de imagens da Black Forest Labs, successor do SDXL
- FLUX 1.1 Pro: versão mais recente do FLUX com melhor qualidade e NSFW capabilities
- FLUX Dev: versão de desenvolvimento aberta do FLUX
- Architecture difference: FLUX usa Transformer duplo (text + image) em vez de UNet — afeta como o prompt é processado
- Prompt format: FLUX funciona melhor com prompts mais naturais do que as tags do SD/Pony
- NSFW variant: versões NSFW do FLUX treinadas com conteúdo adulto
- Guidance scale no FLUX: chamado de `guidance` no ComfyUI nodes para FLUX (diferente de CFG scale no SD)
- CLIP skip: FLUX usa CLIP-L como text encoder — CLIP skip geralmente não necessário (diferente de SD 1.5)
- Resolution: FLUX 1.1 Pro suporta 1024×1024 nativo; SDXL era 1024×1024
- T5 text encoder: FLUX usa T5-XXL como text encoder além do CLIP — entende prompts mais longos e complexos
- Fill + Redux: técnicas específicas do FLUX para inpainting e geração baseada em referência
- NSFW in FLUX: FLUX 1.1 Pro NSFW gera conteúdo explícito de forma mais confiável que SD XL base

## Como funciona
1. Baixe o checkpoint FLUX 1.1 Pro NSFW ou FLUX Dev NSFW
2. Use o ComfyUI com nós FLUX específicos (FLUX Guidance, CLIP Text Encode FLUX)
3. Escreva prompts naturais em inglês para FLUX (não precisa de tags Danbooru, mas funciona)
4. Configure guidance scale: 3.5-4.5 para FLUX (diferente do CFG 7-12 do SD)
5. Para NSFW: adicione termos diretamente no prompt, FLUX 1.1 Pro entende bem descrições explícitas
6. Para qualidade: use `masterpiece, best quality, raw photo, 8k uhd` no início do prompt
7. Use negative prompts se necessário, mas FLUX é menos sensível a negatives que SD
8. Resolução: comece com 1024×1024 para melhores resultados da FLUX 1.1 Pro
9. T5 encoder: FLUX processa melhor prompts longos e descritivos que SDXL
10. Use Fill node para edições localizadas e Redux para manter consistência de personagem

## Ideias reutilizáveis para MakaiCode
- Dual text encoder architecture as dual conditioning — MakaiCode pode ter múltiplos inputs de condicionamento
- Guidance scale as effect intensity — similar a controle de intensidade de efeitos no MakaiCode renderer
- CLIP + T5 as compound input system — múltiplas fontes de input no MakaiCode runtime
- Fill/Redux as localized effect — efeito localizado como pass no MakaiCode effect graph
- Natural language prompting as config schema — MakaiCode pode aceitar prompts em linguagem natural para configuração

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)