# Playbook: Treinar LoRA do Zero

## Objetivo
Guiar passo-a-passo o treinamento de uma LoRA para Stable Diffusion, desde a coleta do dataset até o teste do checkpoint.

## Pré-requisitos
- Python 3.10+ com PyTorch e CUDA
- `sd-scripts` clonado (kohya-ss)
- GPU com 8-12GB VRAM (para LoRA) ou 16-24GB (para fine-tune)
- Imagens de referência do personagem/estilo (mínimo 15-20, ideal 50-100)

## Passo a Passo

### 1. Preparar Dataset
```
dataset/
├── images/
│   ├── 001.png
│   ├── 002.png
│   └── ...
├── metadata.json     # (opcional) captions por imagem
└── config.toml       # configuração do dataset
```

**Regras para imagens:**
- Resolução mínima 512×512 (SD1.5) ou 1024×1024 (SDXL)
- Faces/não borradas (remova fotos tremidas)
- Variedade: ângulos, expressões, iluminação, fundos
- Evite imagens com água, texto, ou censura
- Renomeie para `nomedo_001.png`, `nomedo_002.png`, etc.

### 2. Criar Captions
```bash
# Opção A: WD14 Tagger (auto-tagging)
python finetune/tag_images_by_wd14_tagger.py \
    --batch_size 4 \
    --repo_id "SmilingWolf/wd-v1-4-moat-tagger-v2" \
    --dataset_dir dataset/images/ \
    --recursive

# Opção B: BLIP captioning
python finetune/make_captions.py \
    --dataset_dir dataset/images/
```

**Dica NSFW**: WD14 costuma censurar tags NSFW. Use `SmilingWolf/wd-v1-4-moat-tagger-v2` que tem melhor cobertura.

### 3. Escrever Config TOML
```toml
# config.toml
[datasets]
[[datasets.subsets]]
image_dir = "dataset/images"
metadata_file = "dataset/metadata.json"
num_repeats = 10               # quantas vezes cada imagem repete por época
shuffle_caption = true
keep_tokens = 1                # quantos tokens fixos no início (trigger word)
caption_dropout_rate = 0.05    # drop 5% das captions para CFG
token_warmup_min = 1           # warmup de tokens
token_warmup_step = 500
```

### 4. Escolher Trigger Word
A trigger word é uma palavra rara que o modelo associará ao personagem.

**Boas práticas:**
- Palavra inventada (ex: `shnugls`, `zorf`, `blixar`)
- Sem significado em inglês (evite nomes comuns)
- 3-8 letras, fácil de lembrar
- Adicione no início de todas as captions: `shnugls, 1girl, blue eyes, ...`

### 5. Treinar LoRA
```bash
# SDXL
accelerate launch --num_cpu_threads_per_process 2 sdxl_train_network.py \
    --pretrained_model_name_or_path "modelo_base.safetensors" \
    --dataset_config config.toml \
    --output_dir "output/lora-nome" \
    --network_module "networks.lora" \
    --network_dim 64 \
    --network_alpha 32 \
    --learning_rate 1e-4 \
    --lr_scheduler "cosine" \
    --lr_warmup_steps 500 \
    --train_batch_size 2 \
    --max_train_steps 2000 \
    --save_every_n_steps 500 \
    --mixed_precision "bf16" \
    --save_precision "bf16" \
    --seed 42 \
    --cache_latents \
    --cache_latents_to_disk \
    --optimizer_type "AdamW8bit" \
    --max_data_loader_n_workers 2 \
    --sample_every_n_steps 500 \
    --sample_prompts "sample.toml"

# FLUX
accelerate launch --num_cpu_threads_per_process 2 flux_train_network.py \
    --pretrained_model_name_or_path "flux_model" \
    --dataset_config config.toml \
    --output_dir "output/lora-flux" \
    --network_module "networks.lora_flux" \
    --network_dim 8 \
    --network_alpha 4 \
    --learning_rate 8e-5 \
    --max_train_steps 2000 \
    --cache_text_encoder_outputs \
    --cache_latents_to_disk \
    --optimizer_type "AdamW8bit" \
    --sample_every_n_steps 500
```

### 6. Monitorar Treino
- Amostras geradas a cada N steps em `output/samples/`
- Loss deve diminuir consistentemente
- Se loss oscilar muito: reduzir learning rate
- Se loss não diminuir: aumentar steps ou revisar dataset

### 7. Testar LoRA
```bash
# Com gen_img.py (sd-scripts)
python gen_img.py \
    --ckpt "modelo_base.safetensors" \
    --network_module networks.lora \
    --network_weights "output/lora-nome/lora-2000.safetensors" \
    --network_mul 0.8 \
    --prompt "trigger_word, 1girl, masterpiece, best quality" \
    --negative_prompt "low quality, worst quality" \
    --seed 42 \
    --steps 28 \
    --scale 7
```

### 8. Ajustar Peso da LoRA
- **0.5-0.7**: Sutil, preserva estilo do modelo base
- **0.7-0.9**: Balanço ideal (comece aqui)
- **0.9-1.0**: Forte, próximo ao overfit
- **>1.0**: Raramente bom — causa artefatos

## Troubleshooting
| Problema | Causa | Solução |
|---|---|---|
| Loss não diminui | LR muito baixo ou dataset pequeno | Aumentar LR ou adicionar imagens |
| Loss oscila muito | LR muito alto | Reduzir LR |
| Imagens geradas não parecem o personagem | Trigger word não está nas captions | Verificar captions |
| Personagem aparece mas frágil | Dataset small ou underfit | Mais imagens ou mais steps |
| Personagem igual em toda imagem | Overfit | Reduzir num_repeats, adicionar variedade |
| Fundo sempre igual | Dataset sem variação de fundo | Adicionar imagens com fundos diferentes |
| VRAM OOM | Batch size ou resolução alta | Reduzir batch_size (--train_batch_size 1) |
