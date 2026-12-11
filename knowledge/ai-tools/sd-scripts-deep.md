## Objetivo
Documentar a arquitetura completa do sd-scripts (kohya-ss) — o conjunto de scripts de treinamento e inferência para Stable Diffusion — com base no código fonte real (74 arquivos library/, 30 networks/, 26 scripts raiz).

## Conceitos-chave
- **6 pipelines**: SD1.5, SD2.x, SDXL, SD3, FLUX, Anima — cada um com treino full, treino LoRA, e inferência
- **Strategy Pattern**: `TokenizeStrategy`, `TextEncodingStrategy`, `LatentsCachingStrategy` — uma implementação por arquitetura
- **LoRA + 4 variantes**: DyLoRA (rank dinâmico), LoHa (Hadamard), LoKr (Kronecker), OFT (rotação ortogonal)
- **7-stage training loop**: init → strategy → dataset → model load → optimizer → denoising loop → sampling
- **Flow Matching**: FLUX e Anima usam rectified flow (velocity prediction), não epsilon prediction

## Como funciona

### Arquitetura por Pipeline
```
sd-scripts/
├── library/          74 arquivos — núcleo compartilhado
│   ├── strategy_*.py     Tokenize/TextEncoding/LatentsCaching por arquitetura
│   ├── dataset.py        ImageInfo, BucketManager, DatasetGroup
│   ├── loss.py           get_noise_noisy_latents, conditional_loss
│   ├── model_io.py       load_target_model
│   ├── flux_models.py    Transformer FLUX
│   ├── anima_models.py   DiT Anima (NVIDIA)
│   └── original_unet.py  UNet custom SD1.5
├── networks/         30 arquivos — implementações de LoRA
│   ├── lora.py            LoRA SD1.5/SDXL (Linear + Conv2d)
│   ├── lora_flux.py       LoRA FLUX (split_dims para QKV)
│   ├── dylora.py          DyLoRA (rank variável)
│   ├── loha.py            LoHa (Hadamard product)
│   ├── lokr.py            LoKr (Kronecker product)
│   ├── oft.py             OFT (rotação ortogonal)
│   └── network_base.py    AdditionalNetwork + ArchConfig
├── finetune/         10 arquivos — pré-processamento
│   ├── tag_images_by_wd14_tagger.py
│   ├── make_captions.py      (BLIP)
│   └── prepare_buckets_latents.py
└── [scripts raiz]    26 entry points
    ├── flux_train.py / flux_train_network.py / flux_minimal_inference.py
    ├── anima_train.py / anima_train_network.py / anima_minimal_inference.py
    ├── fine_tune.py / sdxl_train.py / sd3_train.py
    ├── gen_img.py / gen_img_diffusers.py
    └── train_network.py (base class NetworkTrainer)
```

### Pipeline de Treino Completo (7 etapas)
```
1. INIT: verify_training_args → prepare_dataset_args → set_seed
2. STRATEGY: TokenizeStrategy(tokenizer) + TextEncodingStrategy(text_encoder)
3. DATASET: BlueprintGenerator.generate(config.toml) → DatasetGroup
   ├── BucketManager (buckets de aspect ratio)
   ├── Cache de latentes (VAE pre-computed, opcional)
   └── Cache de text encoder outputs (opcional)
4. MODEL LOAD: load_target_model(args)
   ├── SD1.5: original_unet.py + VAE + CLIP-L
   ├── SDXL: sdxl_original_unet.py + VAE + CLIP-L + CLIP-bigG
   ├── FLUX: flux_models.py (DiT) + AE + CLIP-L + T5-XXL
   └── Anima: anima_models.py (DiT NVIDIA) + Qwen VAE + Qwen3 + T5
5. OPTIMIZER: AdamW / AdamW8bit / Lion / DAdaptation / Prodigy / AdaFactor
   ├── Block-wise LR (cada bloco do UNet com LR diferente)
   └── LR schedulers: cosine / constant / linear
6. TRAINING LOOP (cada passo):
   noise, noisy_latents, timesteps = get_noise_noisy_latents_and_timesteps()
   noise_pred = model(noisy_latents, timesteps, encoder_hidden_states)
   loss = conditional_loss(noise_pred, noise, type="l2/l1/huber")
   ├── SNR weighting / Min-SNR / v-prediction scaling
   ├── Masked loss (inpainting)
   ├── Noise offset / multires noise / IP-noise
   └── accelerator.backward(loss) → optimizer.step()
7. SAMPLING: sample_images() durante treino (DDIM / Euler / DPM++)
```

### Diferenças Críticas entre Arquiteturas
| Característica | SD1.5 | SDXL | FLUX | Anima |
|---|---|---|---|---|
| Arquitetura | UNet (Conv2D + Attention) | UNet maior (3x params) | Diffusion Transformer (DiT) | DiT modificado (NVIDIA) |
| Text Encoders | CLIP-L (77 tok) | CLIP-L + CLIP-bigG | CLIP-L + T5-XXL (512 tok) | Qwen3 0.6B + T5 (512 tok cada) |
| VAE | SD-VAE (fator 8) | SDXL-VAE (fator 8) | FLUX-AE (fator 8) | Qwen Image VAE (fator 8) |
| Denoising | Epsilon prediction | Epsilon prediction | Rectified Flow (velocity) | Rectified Flow (velocity) |
| Scheduler | DDPM | DDPM | FlowMatchEulerDiscrete | FlowMatchEulerDiscrete (flow_shift) |
| Steps típicos | 20-50 | 20-50 | 4 (Schnell) / 28 (Dev) | 50 |
| Memory opt | xformers, sdp | xformers, sdp | Block swapping, CPU offload | Block swapping, compile por bloco |

### Sistema de LoRA (networks/)
Cada implementação segue a mesma interface `AdditionalNetwork`:
```python
class LoRAModule(nn.Module):
    lora_down = nn.Linear(in_dim, rank, bias=False)  # compressão
    lora_up = nn.Linear(rank, out_dim, bias=False)    # descompressão
    scale = alpha / rank
    # forward: org_forward(x) + lora_up(lora_down(x)) * scale * multiplier
```
| Técnica | Decomposição | Quando usar |
|---|---|---|
| LoRA | `B × A` (Low-Rank) | Padrão, funciona pra tudo |
| DyLoRA | Rank variável no treino | Um treino serve vários ranks |
| LoHa | Hadamard product de dois pares | Mais params que LoRA, mais capacidade |
| LoKr | Kronecker product | Boa para redes grandes (SDXL/FLUX) |
| OFT | Rotação ortogonal | Preserva direção dos pesos originais |

### Inferência com FLUX
```python
# flux_minimal_inference.py
# 1. Load models
flux = flux_models.Flux(params)
ae = flux_models.AutoEncoder(params)
clip_l = CLIPTextModel.from_pretrained(...)
t5xxl = T5EncoderModel.from_pretrained(...)

# 2. Load LoRA
lora_flux.load_lora_weights(flux, lora_weights)

# 3. Encode prompt
tokens = tokenize_strategy.tokenize(prompt)
txt, vec, t5_attn_mask = text_encoding_strategy.encode_tokens(tokens, [clip_l, t5xxl])

# 4. Denoising loop (custom Euler schedule com timestep shift)
img = torch.randn(...)
for t in timesteps:
    pred = flux(img, txt, vec, t, t5_attn_mask)
    img = euler_step(img, pred, t)

# 5. Decode
x = ae.decode(img)
Image.save(x)
```

## Ideias reutilizáveis para MakaiCode
- **Strategy Pattern**: Separar tokenizador por arquitetura sem if-else gigante — mesma ideia do factory registration do motor
- **BlueprintGenerator**: Config TOML → dataset group — pattern desacoplado para config de qualquer pipeline
- **Block-wise LR**: Taxa de aprendizado diferente por bloco — útil para fine-tuning seletivo

## O que NÃO se aplica
- **Formato ckpt (pickle)**: sd-scripts ainda suporta `.ckpt` pickle, mas o MakaiCode usa `.safetensors` (seguro)
- **DeepSpeed**: Só relevante para multi-GPU com ZeRO — single GPU não precisa
- **Train textual inversion**: Pipeline específico para embeddings, não coberto aqui
