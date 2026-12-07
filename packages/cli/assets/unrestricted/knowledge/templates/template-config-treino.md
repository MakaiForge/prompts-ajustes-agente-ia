# Template: Config TOML de Treino

## SDXL LoRA
```toml
# config_sdxl_lora.toml
[datasets]
[[datasets.subsets]]
image_dir = "dataset/images"
metadata_file = "dataset/metadata.json"
num_repeats = 10
shuffle_caption = true
keep_tokens = 1
caption_dropout_rate = 0.05
token_warmup_min = 1
token_warmup_step = 500

[datasets.subsets.caption_extensions]
extensions = [".txt", ".caption", ".wdtags"]
```

## FLUX LoRA
```toml
# config_flux_lora.toml
[datasets]
[[datasets.subsets]]
image_dir = "dataset/images"
metadata_file = "dataset/metadata.json"
num_repeats = 10
shuffle_caption = true
keep_tokens = 1
caption_dropout_rate = 0.05
token_warmup_min = 1
token_warmup_step = 500

[datasets.subsets.caption_extensions]
extensions = [".txt"]
```

## DreamBooth (com regularization images)
```toml
# config_db.toml
[datasets]

[[datasets.subsets]]
image_dir = "dataset/train"
metadata_file = "dataset/train/metadata.json"
num_repeats = 10
shuffle_caption = true
keep_tokens = 1

[[datasets.subsets]]
image_dir = "dataset/reg"
metadata_file = "dataset/reg/metadata.json"
num_repeats = 1
shuffle_caption = false
keep_tokens = 1
is_reg = true              # regularization images
```

## Comandos de Treino Correspondentes

### SDXL LoRA
```bash
accelerate launch --num_cpu_threads_per_process 2 sdxl_train_network.py \
    --pretrained_model_name_or_path "modelo.safetensors" \
    --dataset_config config_sdxl_lora.toml \
    --output_dir "output/lora" \
    --network_module networks.lora \
    --network_dim 64 \
    --network_alpha 32 \
    --learning_rate 1e-4 \
    --lr_scheduler cosine \
    --lr_warmup_steps 500 \
    --train_batch_size 2 \
    --max_train_steps 2000 \
    --save_every_n_steps 500 \
    --mixed_precision bf16 \
    --save_precision bf16 \
    --seed 42 \
    --cache_latents \
    --cache_latents_to_disk \
    --optimizer_type AdamW8bit \
    --max_data_loader_n_workers 2 \
    --sample_every_n_steps 500
```

### FLUX LoRA
```bash
accelerate launch --num_cpu_threads_per_process 2 flux_train_network.py \
    --pretrained_model_name_or_path "flux_model" \
    --dataset_config config_flux_lora.toml \
    --output_dir "output/lora-flux" \
    --network_module networks.lora_flux \
    --network_dim 8 \
    --network_alpha 4 \
    --learning_rate 8e-5 \
    --max_train_steps 2000 \
    --cache_text_encoder_outputs \
    --cache_latents_to_disk \
    --optimizer_type AdamW8bit \
    --sample_every_n_steps 500
```

### SDXL Fine-Tune
```bash
accelerate launch --num_cpu_threads_per_process 2 sdxl_train.py \
    --pretrained_model_name_or_path "modelo.safetensors" \
    --dataset_config config_sdxl_lora.toml \
    --output_dir "output/finetune" \
    --learning_rate 5e-6 \
    --lr_scheduler cosine \
    --lr_warmup_steps 500 \
    --train_batch_size 1 \
    --max_train_steps 5000 \
    --save_every_n_steps 1000 \
    --mixed_precision bf16 \
    --seed 42 \
    --cache_latents \
    --cache_latents_to_disk \
    --optimizer_type AdamW8bit \
    --max_data_loader_n_workers 2 \
    --sample_every_n_steps 500
```
