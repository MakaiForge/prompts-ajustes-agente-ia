# Guia Para Ilustrious XL (Modelo Premium)

## Objetivo
Guia definitivo para usuários avançados do modelo Ilustrious XL (e versões beta/Alpha), uma das melhores opções para gerações NSFW de alta qualidade com foco em anime e ilustração.

## Conceitos-chave
- Ilustrious XL: modelo SDXL refinado focado em anime NSFW de alta qualidade
- Multiple checkpoints: Ilustrious XL tem versões Alpha, Beta, e final releases — cada uma com força diferente
- Pony compatibility: funciona com tags Danbooru como Pony mas com qualidade superior (SDXL base)
- Fine-tuned on NSFW: treinado especificamente em conteúdo adulto de alta qualidade
- High resolution: SDXL base suporta 1024×1024 nativo, melhor que SD 1.5
- Style consistency: Ilustrious mantém consistência de estilo entre gerações melhor que modelos genéricos
- Quality tags: `masterpiece, best quality, absurdres` como prefixo padrão em Ilustrious
- Mix models: Ilustrious pode ser misturado com outros checkpoints para efeitos específicos
- LoRA compatibility: funciona com LoRAs de SDXL e Pony devido à base SDXL
- Prompt style: mistura de tags (Pony-style) com prompts descritivos (SDXL-style) — flexível
- CFG scale: 5-8 para Ilustrious XL (menor que SD padrão devido à fine-tuning)
- Steps: 25-40 para Ilustrious XL (diferente de SD 1.5 que precisa de mais steps)
- Sampler: DPM++ 2M Karras ou Euler recommended para Ilustrious XL

## Como funciona
1. Baixe a versão mais recente do checkpoint Ilustrious XL da CivitAI ou HuggingFace
2. Configure no Automatic1111, ComfyUI ou Forge: selecione o checkpoint Ilustrious XL
3. Use CFG scale entre 5-8 (comece com 7, ajuste conforme necessário)
4. Steps: 25-40 (comece com 30, aumente se a qualidade não satisfazer)
5. Resolução: 1024×1024 para SDXL ou 768×1152 para formato retrato
6. Estruture o prompt misturando tags Pony com prompts descritivos SDXL:
   - Prefixo de qualidade: `masterpiece, best quality, absurdres`
   - Características do personagem: `1girl, [hair], [eyes], [outfit]`
   - Cena e ação: `standing, [pose], [setting]`
   - Tags explícitas na ordem de importância
7. Use negative prompts compatíveis com SDXL
8. Experimente LoRAs de SDXL para personalizar o estilo ou personagem
9. Salve checkpoints intermediários quando encontrar resultados bons — para fine-tuning futuro
10. Monitor CivitAI para novas versões e LoRAs específicos para Ilustrious XL

## Ideias reutilizáveis para MakaiCode
- Checkpoint versions as build variants — diferentes versões como variantes de build no MakaiCode
- CFG scale as configuration tuning — parâmetro de ajuste fino similar a configurações no MakaiCode renderer
- Mix models as module composition — combinações de checkpoints como composição de módulos no MakaiCode
- LoRA compatibility as plugin system — LoRAs como plugins que estendem o modelo base no MakaiCode
- Prompt flexibility as config format — modelo aceita múltiplos formatos de config no MakaiCode
- Fine-tuning on specific content como specialization — pipeline do MakaiCode pode ter versões especializadas por caso de uso

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)