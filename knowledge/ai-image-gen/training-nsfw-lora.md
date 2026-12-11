# Como Treinar LoRA NSFW (atualizado com FLUX)

## Objetivo
Guia completo para treinar suas próprias LoRAs NSFW usando Kohya_ss, cobrindo preparação de dataset, captioning, configurações de treinamento para SD 1.5, SDXL e FLUX, e troubleshooting de problemas comuns.

## Conceitos-chave
- LoRA (Low-Rank Adaptation): arquivo pequeno (1-200MB) que modifica um checkpoint existente sem substituí-lo
- Kohya_ss: melhor ferramenta UI para treinar LoRAs, com suporte a SD 1.5, SDXL e FLUX
- Dataset preparation: coleta de imagens do sujeito/estilo a ser treinado
- Captioning: descrição textual de cada imagem de treinamento (BLIP para realismo, WD14 para anime)
- Regularization images: imagens auxiliares que evitam overfitting (opcional, dobram o tempo de treino)
- Repeats: número de vezes que cada imagem é passada por epoch, definido pelo nome da pasta
- Steps to convergence: SD1.5 precisa de 1500-3000 steps, SDXL 10GB+ VRAM, FLUX 16GB+ VRAM
- Overfitting: modelo fica "pixelado como argila" quando treinado demais — solução: usar epoch anterior
- Underfitting: modelo não aprende o sujeito — solução: retomar treinamento com mais epochs
- Network Rank/Dimension: 256 para style LoRAs, 128 para character LoRAs
- bf16 vs fp16: bf16 treina mais rápido mas requer GPU 30XX/40XX
- Latent caching: evitar cache em disco para SD1.5 (mais rápido), necessário para SDXL com pouca VRAM

## Como funciona
1. Prepare dataset: 11-50 imagens de alta qualidade, retratos variados, sem mãos estranhas
2. Crie estrutura de pastas: `img/REPEATS_TRIGGER_CLASS/`, saiba em `output/`, `reg/` (opcional)
3. Instale Kohya_ss: `git clone` → `cd kohya_ss` → `./setup.bat` → opção 4 para GUI
4. Captioning: use BLIP para realismo ou WD14 para anime, com prefixo trigger word
5. Carregue configuração JSON no Kohya (aba LoRA, não Dreambooth)
6. Configure: pasta de imagens, saída, nome do modelo, epochs (6 para começar)
7. Inicie treinamento e monitore samples a cada 100-400 steps
8. Avalie supertraining (pixelado) vs undertraining (detalhes faltando)
9. Use a LoRA resultante combinando com checkpoint base via `<lora:NOME:PESO>`

## Ideias reutilizáveis para MakaiCode
- Training as configuration (LoRA como módulo de personalização) — pattern de extensões no MakaiCode
- Dataset preparation pipeline — similar ao pipeline de assets do MakaiCode (coleta → processamento → output)
- Repeats as a scheduling mechanism — como scheduling de passos de renderização no MakaiCode
- Latent caching tradeoff (speed vs memory) — similar ao tradeoff de quality vs performance no MakaiCode renderer
- Epoch-based checkpointing como modelo de snapshots de estado — útil para debugging de pipelines
- Network Rank/Dimension as capacity control — análogo ao controle de qualidade/resolução no MakaiCode

## O que NÃO se aplica
- Não se aplica ao rendering de wallpapers no MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao desktop integration
- Não se aplica à geração de texturas .tex
- Não se aplica ao runtime ou lógica de efeitos do MakaiCode