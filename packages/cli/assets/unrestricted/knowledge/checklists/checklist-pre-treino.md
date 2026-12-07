# Checklist: Pré-Treino

## Dataset
- [ ] Mínimo 20 imagens (ideal 50-100)
- [ ] Resolução adequada (512+ para SD1.5, 1024+ para SDXL/FLUX)
- [ ] Imagens nítidas (sem blur, sem compressão)
- [ ] Variedade: ângulos, expressões, iluminação, fundos
- [ ] Sem água, texto, censura, logos
- [ ] Todas as imagens têm caption/descrição
- [ ] Trigger word presente no início de TODAS as captions
- [ ] Captions em inglês (SD entende melhor)
- [ ] Dataset dividido: 80% treino, 20% validação (para fine-tune)
- [ ] `num_repeats` proporcional ao tamanho do dataset (<10x para >100 imagens, >10x para <50 imagens)

## Configuração Técnica
- [ ] `--network_dim` compatível com o tamanho do dataset (64 para >100 imagens, 128+ para >500)
- [ ] `--network_alpha` ≤ `--network_dim` (idealmente `dim/2`)
- [ ] Learning rate adequado ao optimizer (1e-4 para AdamW, 5e-6 para DAdaptation)
- [ ] `--cache_latents` ativado (economiza ~30% VRAM)
- [ ] `--cache_latents_to_disk` ativado (não precisa recalcular)
- [ ] `--cache_text_encoder_outputs` ativado (se disponível)
- [ ] `--mixed_precision bf16` (ou fp16 se GPU não suportar bf16)

## FLUX-Specific
- [ ] `--network_module networks.lora_flux` (não lora)
- [ ] `--network_dim` entre 4-32 (FLUX é sensível a rank alto)
- [ ] `--cache_text_encoder_outputs` ativado (T5-XXL é pesado)
- [ ] Block swapping configurado (--blocks_to_swap)
- [ ] CPU offload ativado (se VRAM < 24GB)

## Anima-Specific
- [ ] `--flow_shift` configurado (default 2.0)
- [ ] `--compile` ativado (torch.compile por bloco)
- [ ] Qwen3 + T5 tokenizers carregados
- [ ] `--split_attn` ativado

## Monitoramento
- [ ] TensorBoard ou wandb configurado
- [ ] Sample prompts definidos (`sample.toml`)
- [ ] `--sample_every_n_steps` ≤ 500 (para ver progresso)
- [ ] `--save_every_n_steps` ≤ 1000 (para não perder se crashar)
- [ ] VRAM livre suficiente (8GB+ para LoRA, 16GB+ para fine-tune)
- [ ] Disco com espaço para checkpoints (100MB por LoRA, 7GB+ por fine-tune)

## Pós-Treino
- [ ] Testar LoRA com peso 0.5, 0.7, 0.9
- [ ] Testar em múltiplos prompts (não só o trigger)
- [ ] Testar com seeds diferentes
- [ ] Verificar se o personagem não vaza para outras imagens (sem trigger)
