## Objetivo
Documentar o pipeline completo de treinamento de modelos Stable Diffusion — desde a preparação do dataset até a geração de amostras — com base no código fonte do sd-scripts (kohya-ss).

## Conceitos-chave
- **7-stage pipeline**: Init → Strategy → Dataset → Model Load → Optimizer → Training Loop → Sampling
- **3 tipos de treino**: Fine-tuning (full UNet), DreamBooth (com class images), LoRA/Network (apenas adaptadores)
- **Cache de latentes**: Pre-computar VAE latentes antes do treino — reduz uso de VRAM em ~30%
- **BucketManager**: Agrupa imagens por aspect ratio — evita padding e resize distorcivo
- **Noise injection**: Noise offset, multires noise, IP-noise — melhoram qualidade em altos CFG

## Como funciona

### Etapa 1: Init
```python
verify_training_args(args)        # valida consistência dos args
prepare_dataset_args(args)        # normaliza paths de dataset
prepare_deepspeed_args(args)      # configura DeepSpeed (se multi-GPU)
setup_logging(args, reset=True)
set_seed(args.seed)
```
### Etapa 2: Strategy Pattern
`strategy_base.py` define classes abstratas:
- `TokenizeStrategy.tokenize(text)` → tokens
- `TextEncodingStrategy.encode_tokens(tokens, models)` → embeddings
- `LatentsCachingStrategy` → cache de latentes VAE
- `TextEncoderOutputsCachingStrategy` → cache de outputs do text encoder

Cada arquitetura tem sua própria strategy: `strategy_sd.py`, `strategy_sdxl.py`, `strategy_flux.py`, `strategy_anima.py`, etc.

### Etapa 3: Dataset
```toml
# config.toml
[datasets]
[[datasets.subsets]]
image_dir = "path/to/images"
metadata_file = "path/to/metadata.json"
num_repeats = 1
shuffle_caption = true
caption_dropout_rate = 0.05
```
`BlueprintGenerator.generate(config)` → `DatasetGroup`:
- `BucketManager`: calcula buckets de aspect ratio (ex: 512×512, 512×768, 768×512)
- Cache de latentes: `cache_batch_latents()` — pre-computa VAE latents em disco
- Cache de text encoder outputs: opcional, via `TextEncoderOutputsCachingStrategy`
- Suporte a DreamBooth (class images + regularization images)

### Etapa 4: Model Loading
`load_target_model()` carrega o modelo base:
- SD1.5/SD2.x: UNet via `original_unet.py` + VAE + CLIP-L
- SDXL: UNet via `sdxl_original_unet.py` + VAE + CLIP-L + CLIP-bigG
- FLUX: DiT via `flux_models.py` + AE + CLIP-L + T5-XXL
- Anima: DiT via `anima_models.py` + Qwen VAE + Qwen3 0.6B + T5

### Etapa 5: Optimizer
| Optimizer | Quando usar |
|---|---|
| AdamW | Padrão, mais estável |
| AdamW8bit | Menos VRAM que AdamW |
| Lion | Mais rápido, menos memória |
| DAdaptation | LR automática |
| Prodigy | LR automática + Prodigy scheduling |
| AdaFactor | Mínimo VRAM, qualidade menor |

Block-wise LR: cada bloco do UNet pode ter LR diferente (23 blocos no SDXL).

### Etapa 6: Training Loop
```python
# Cada passo:
noise, noisy_latents, timesteps = get_noise_noisy_latents_and_timesteps(
    args, noise_scheduler, latents
)
noise_pred = model(noisy_latents, timesteps, encoder_hidden_states)
loss = conditional_loss(noise_pred, noise, loss_type="l2")

# Opcionais avançados:
# - SNR weighting: apply_snr_weight(noise_pred, noise, timesteps, noise_scheduler)
# - Min-SNR: min_snr_gamma = 5.0
# - v-prediction scaling: loss = loss * v_prediction_scale
# - Masked loss: loss = loss * mask (para inpainting)
# - Noise offset: noise += offset_noise * torch.randn_like(noise)
# - Multires noise: noise += multires_noise(noise, size=64, depth=4)
# - IP-noise: noise = ip_noise(noise, gamma=0.5)

accelerator.backward(loss)
optimizer.step()
lr_scheduler.step()
```

### Etapa 7: Sampling (Amostras durante treino)
`sample_images()` gera amostras periódicas durante o treino para monitorar qualidade:
- Schedulers: DDIM, PNDM, Euler, DPM++, LMS, Heun
- Prompt parsing: `.txt`, `.toml`, `.json` com flags avançadas
- Multi-GPU: via `accelerate.PartialState`

### LoRA Training Detail
O `train_network.py` (2047 linhas) é a base para todos os treinos LoRA:
```python
class NetworkTrainer:
    def train(self, args):
        # 1. Load model (UNet congelado)
        # 2. Load LoRA network on top
        # 3. Freeze UNet, only train LoRA params
        # 4. Training loop (mesmo que full fine-tune)
        # 5. Save only LoRA weights (∼100MB vs 2-7GB)
```

### DreamBooth vs Fine-Tuning vs LoRA
| Aspecto | Fine-Tuning | DreamBooth | LoRA |
|---|---|---|---|
| Parâmetros | UNet inteiro | UNet + class images | Apenas adaptadores (∼0.1%) |
| VRAM | 16-24GB | 16-24GB | 8-12GB |
| Tempo | Horas-dias | Horas | Minutos-horas |
| Tamanho output | 2-7GB | 2-7GB | ∼100MB |
| Qualidade | Alta | Alta (com regul.) | Boa |
| Overfit | Alto risco | Baixo (reg images) | Baixo |

## Ideias reutilizáveis para MakaiCode
- **Cache de latentes**: Pre-computar antes do treino — reduz VRAM sem perder qualidade
- **BucketManager**: Evitar padding desnecessário — útil para datasets com imagens de tamanhos variados
- **Noise offset**: Técnica simples que melhora qualidade em CFG altos — pode ser aplicada em qualquer pipeline de difusão

## O que NÃO se aplica
- **Treino de ControlNet**: Usa `tool_add_control.py` + `tutorial_train.py` — pipeline diferente do fine-tuning padrão
- **Textual Inversion**: Treina apenas embeddings (não LoRA) — pipeline separado (`train_textual_inversion.py`)
- **Multi-GPU**: sd-scripts suporta via Accelerate + DeepSpeed, mas single GPU é o caso mais comum
