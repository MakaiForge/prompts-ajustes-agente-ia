# Treino de LoRA (sd-scripts/kohya) — Internals

Manual interno do **método real de treino de LoRA de personagem** usado no projeto IAS,
documentado a partir da leitura direta dos arquivos em `codigo_scripts/stable-diffusion/`
(sem modificar nada). Caso real completo: a LoRA **`lila_v1`** (treinada em 02/08/2026).

- **Entry points**: `treino/instalar.sh` (setup), `treino/config-lora.toml` + `treino/config-dataset.toml` (configs), `dataset/gerar-variedade.sh` → `dataset/analisar-dataset.py` → `dataset/montar-treino.py` (dataset), `treino/sd-scripts/sdxl_train_network.py` (treino)
- **Checkpoint base**: `webui/models/Stable-diffusion/reedXXXIllustrious_v150.safetensors` (Illustrious/SDXL)
- **Resultado**: `treino/output/lila_v1.safetensors` → instalado em `webui/models/Lora/` e usado como `<lora:lila_v1:0.8>`
- **Data de análise**: 03/08/2026
- **sd-scripts commit**: `37a1cbb` (clone git em `treino/sd-scripts/`)

Este doc complementa `sd-webui/batch-pipeline-internals.md` (a geração das fotos usadas de
dataset), `sd-webui/sd-webui-wd14-tagger.md`/`extensions/wd14-tagger/wd14-tagger-internals.md`
(analisador de tags) e os genéricos `ai-tools/sd-scripts.md`, `ai-tools/sd-training-pipeline.md`,
`playbooks/playbook-treinar-lora.md`, `templates/template-config-treino.md`. Aqui o foco é
**o fluxo completo como roda hoje** com caminhos e valores reais.

---

## Objetivo

Treinar uma LoRA de personagem (trigger word fixa, ex. `lila`) sobre o checkpoint
**Illustrious v1.5** usando **kohya sd-scripts** (`sdxl_train_network.py`), com dataset
gerado pelo próprio pipeline (variedade de cenas), **validado por IA (WD14)**, deduplicado
por hash perceptual, **balanceado por cena** e captionado automaticamente com a trigger
como `keep_tokens=1`.

## Visão geral do fluxo (5 etapas)

```
gerar variedade (gerar-variedade.sh → lote/run.sh)
        ↓  outputs/teste-sem-camera/ + outputs/dataset-variedade/
analisar (analisar-dataset.py → WD14 + hash perceptual + artefatos + brinco)
        ↓  dataset/.estado_analise.json + dataset/resultado_analise.json
selecionar/montar (montar-treino.py → balanceado por cena, dedup ah16)
        ↓  dataset/treino/imagens/lila_0000.png + .txt (33 itens)
treinar (sdxl_train_network.py --config_file ../config-lora.toml)
        ↓  treino/output/lila_v1-0000NN.safetensors → lila_v1.safetensors
instalar (copia p/ webui/models/Lora/ + usar <lora:lila_v1:0.8> no pipeline)
```

---

## 1. Setup do ambiente (treino/instalar.sh)

`treino/instalar.sh` cria o venv `treino/venv/` e instala:

| Passo | Comando (instalar.sh) | Versão |
|---|---|---|
| [1/2] | `pip install torch==2.3.1 torchvision --index-url .../cu121` | torch 2.3.1 + cu121 |
| [2/2] | `pip install transformers accelerate diffusers safetensors einops ftfy toml voluptuous timm huggingface-hub requests pillow numpy opencv-python-headless bitsandbytes` | deps do sd-scripts |

- `sd-scripts/` é um **clone git** (não pip) — commit `37a1cbb` — com `.ai/` (prompts p/ IAs), `docs/`, `finetune/`, `library/`, `networks/`, `tools/`.
- Treino roda com **um processo** (`accelerate`, device `cuda`).

## 2. Geração da variedade (dataset/gerar-variedade.sh)

Para cada cena chama o pipeline de geração em lote (`txt2img/lote/run.sh`):

```bash
CENAS="praia rua academia cozinha biblioteca escritorio parque piscina varanda jardim sala banheiro"
"$LOTE" --count "$N" --category solo --personagens lila \
        --cena "$cena" --roupa todas --positions todas --camera todas \
        --steps 30 --no-hires --output dataset-variedade
```

- `N` default = 3 fotos por cena (12 cenas).
- Saída: `outputs/dataset-variedade/` (além da base pré-existente `outputs/teste-sem-camera/`).
- **Sem Hires Fix** (`--no-hires`) → fotos 1024x1024 (câmera normal) ou 832x1216 (ações verticais).
- O seed de cada foto fica registrado no `gerar-variedade.log` (linha `lila | <cena> | ... | seed <n>`), que o `montar-treino.py` usa para saber a cena real de cada foto.

## 3. Análise do dataset (dataset/analisar-dataset.py)

Para cada PNG em `outputs/teste-sem-camera/` (default; aceita outra pasta como arg):

| Passo | O que faz | Refs |
|---|---|---|
| Hash perceptual | `average_hash` de 8 e 16 bits (escala L, LANCZOS, média) p/ detectar duplicatas | `analisar-dataset.py:60` |
| WD14 | `metadata.analyze_image_wd14` (reuso do módulo do pipeline) → tags + rating; só tags com `conf >= 0.35` | `:114-120`, `--threshold` default 0.35 (`:89`) |
| Artefatos | mapeia tags ruins → categoria (`bad_hands`→maos, `extra_fingers`, `censored`, `deformed_eyes`, orelhas, cabelo...) | `ARTEFATOS` `:28` |
| Brinco | detecta `heart-shaped earrings`/`earrings`/`heart earrings` — **marca da personagem** | `BRINCO_TAGS` `:56` |
| Caption | `"lila, 1girl, " + tags ordenadas por confiança` | `make_caption` `:75` |

Estado salvo incrementalmente em `dataset/.estado_analise.json` (cache por arquivo, retomável)
e resumo em `dataset/resultado_analise.json` (totais, prontuário de tags, tamanhos, duplicatas ah16).

## 4. Seleção balanceada (dataset/montar-treino.py)

É o script **usado de verdade** para `lila_v1` (substituiu o `preparar-dataset.py` mais antigo).

```
python3 dataset/montar-treino.py --max-fotos 80 [--sem-copia]
```

| Etapa | Lógica | Refs |
|---|---|---|
| Le estado | `.estado_analise.json` combinado (teste-sem-camera + dataset-variedade) | `:21`, `:89` |
| Exclui | artefatos OU sem brinco | `:91` |
| Dedup | grupos por hash ah16; 1 por grupo (prioriza brinco mais claro) | `:93-106` |
| Cena | mapa seed→cena do `gerar-variedade.log`; fallback: tags WD14 por termos de cada cena | `detectar_cena` `:67`, `CENAS` `:25` |
| Balanceia | **max 15 por cena** (`--max-por-cena`), até 80 fotos; cenas com mais fotos entram primeiro, priorizando brinco claro | `:119-127` |
| Monta | copia `lila_%04d.png` + escreve `lila_%04d.txt` (caption com trigger fixa) em `dataset/treino/imagens/` | `:139-162` |
| Manifesto | `dataset/treino_manifest.json` (arquivo original, cena, caption) | `:164` |

**Resultado real do lila_v1: 33 itens** — `treino_manifest.json`: quarto 15, cozinha 2,
escritorio 2, parque 2, piscina 2, varanda 2, jardim 2, outras 1, praia 1, rua 1, academia 1,
biblioteca 1, sala 1. Balanceado por cena (quarto não vazou para as outras).

Captions de exemplo (`dataset/treino/imagens/lila_0000.txt`):
`lila, 1girl, underwear, earrings, jewelry, breasts, panties, white_thighhighs, solo, ...` — sempre começando com a trigger.

> **Script antigo `preparar-dataset.py`** (não usado no lila_v1): clusteriza por ah8
> (distância Hamming ≤ 2), pega até 2 por cluster, ~60 fotos, copia para `dataset/imagens/`
> + `dataset/captions/` + `dataset_lista.json`. Mantido como alternativa mais simples.

## 5. Treino (configs + sdxl_train_network.py)

### config-lora.toml (treino/)

| Campo | Valor | Nota |
|---|---|---|
| `pretrained_model_name_or_path` | `.../webui/models/Stable-diffusion/reedXXXIllustrious_v150.safetensors` | base Illustrious/SDXL |
| `network_module` | `networks.lora` | LoRA clássica |
| `network_dim` / `network_alpha` | `32` / `16` | rank 32 |
| `output_dir` / `output_name` | `treino/output` / `lila_v1` | |
| `dataset_config` | `treino/config-dataset.toml` | |
| `cache_latents` | `true` | pré-cacheia latents do VAE |
| `mixed_precision` / `save_precision` | `fp16` / `fp16` | |
| `save_every_n_epochs` / `save_last_n_epochs` | `1` / `3` | guarda último 3 checkpoints |
| `max_train_epochs` | `12` | |
| `optimizer_type` | `AdamW` | `torch.optim.adamw.AdamW` |
| `learning_rate` | `1e-4` | |
| `lr_scheduler` / `lr_warmup_steps` | `constant_with_warmup` / `100` | |
| `seed` | `42` | |
| `sdpa` | `true` | PyTorch SDPA |
| `gradient_checkpointing` | `true` | |
| `fp8_base_unet` | `true` | U-Net base em fp8 p/ economizar VRAM |
| `log_with` / `logging_dir` | `tensorboard` / `treino/logs` | |

### config-dataset.toml (treino/)

```toml
[[datasets]]
  resolution = 1024
  enable_bucket = true
  min_bucket_reso = 640
  max_bucket_reso = 2048
  bucket_reso_steps = 64
  batch_size = 1

  [[datasets.subsets]]
    image_dir = ".../dataset/treino/imagens"
    num_repeats = 1
    caption_extension = ".txt"
    shuffle_caption = true
    keep_tokens = 1
```

- `enable_bucket` → imagens 832x1216 e 1024x1024 caem em buckets separados (no run: 19× 832x1216 + 14× 1024x1024, `mean ar error 0.0`).
- `keep_tokens = 1` → a trigger `lila` **não é embaralhada** pelo `shuffle_caption`.

### Comando real

Executado de dentro de `treino/sd-scripts/` (config relativo `../`):

```bash
cd treino/sd-scripts
../venv/bin/accelerate launch sdxl_train_network.py --config_file ../config-lora.toml
```

(`treino.log` mostra `Loading settings from ../config-lora.toml` e `loading model for process 0/1`.)

### O que acontece no treino (do treino.log, run 11:19)

| Item | Valor |
|---|---|
| imagens de treino | 33 (0 reg) |
| buckets | 19 × 832x1216, 14 × 1024x1024 |
| steps | 33 batches/época × 12 épocas = **396 steps** (~2.75s/it) |
| duração | ~18 min (11:19:47 → 11:39:14) |
| dtypes | U-Net `torch.float8_e4m3fn`, text encoders `fp16` |
| LoRA | TE1+TE2: 264 módulos, U-Net: 722 módulos |
| loss final | `avr_loss=0.0806` (oscilando entre ~0.07–0.10) |

Saves: `lila_v1-000001..000011` a cada época, mantendo os últimos 3 (000009/10/11) + final `lila_v1.safetensors`. Tensorboard em `treino/logs/20260802111949/network_train/`.

> **Run anterior (11:17)**: `treino/logs/20260802111713/` existe mas tem só um events do tensorboard de 4K — foi abortado cedo; o definitivo é o 11:19.

## 6. Metadados do modelo (lila_v1.safetensors)

Chaves `ss_*` (spec `modelspec.sai_model_spec 1.0.1`):

| Chave | Valor |
|---|---|
| `ss_learning_rate` / `ss_optimizer` | `0.0001` / `torch.optim.adamw.AdamW` |
| `ss_lr_scheduler` | `constant_with_warmup` |
| `ss_network_dim` / `ss_network_alpha` | `32` / `16` |
| `ss_epoch` / `ss_steps` | `12` / `396` |
| `ss_num_train_images` / `ss_num_batches_per_epoch` | `33` / `33` |
| `ss_sd_model_name` / `ss_base_model_version` | `reedXXXIllustrious_v150.safetensors` / `sdxl_base_v1-0` |
| `ss_fp8_base_unet` | `True` |
| `ss_loss_type` / `ss_seed` | `l2` / `42` |
| `modelspec.title` / `modelspec.date` | `lila_v1` / `2026-08-02T11:39:12` |
| `ss_dataset_dirs` | `{"imagens": {"n_repeats": 1, "img_count": 33}}` |
| `ss_sd_scripts_commit_hash` | `37a1cbbc...` |
| `sshs_legacy_hash` | `54eefae8` |
| `ss_tag_frequency` | `lila:33, 1girl:33, earrings:33, heart_earrings:32, black_hair:33, brown_eyes:33, blush:33, ...` — **trigger em 100% das captions** |

## 7. Instalação e uso

- Copiar `treino/output/lila_v1.safetensors` → `webui/models/Lora/lila_v1.safetensors` (pasta tem 15 LoRAs).
- Uso no pipeline: `LILA_LORA = "<lora:lila_v1:0.8>"` em `txt2img/lote/gerar-lote-reforge.py` (linha 48).

---

## Como treinar uma nova personagem (ex.: Betty)

Mesmo método, trocando persona e trigger:

1. **Gerar variedade**: rodar `dataset/gerar-variedade.sh` com `--personagens betty` (persona já tem wildcards em `webui/extensions/sd-dynamic-prompts/wildcards/personagens/betty/`). A base `outputs/teste-sem-camera/` (usada no lila) serve de referência; o ideal é um lote dedicado `outputs/dataset-variedade-betty/`.
2. **Analisar**: `python3 dataset/analisar-dataset.py <pasta_betty>` → gera `.estado_analise.json` + `resultado_analise.json`.
3. **Montar**: adaptar `montar-treino.py` (a trigger prefixo `lila` está fixa em `:76`/`:158` e o nome de arquivo `lila_%04d` em `:155`; a tabela `CENAS` de detecção de cena em `:25`; `ORIGENS` em `:21`). Rodar `--max-fotos 80` → `dataset/treino/imagens/betty_*.png/.txt`.
4. **Treinar**: duplicar `config-lora.toml`/`config-dataset.toml` trocando `output_name` (ex. `betty_v1`), `output_dir` e o `image_dir` do dataset.
5. **Instalar**: copiar `betty_v1.safetensors` para `webui/models/Lora/` e adicionar `<lora:betty_v1:0.8>` no `gerar-lote-reforge.py` (padrão do `LILA_LORA`).

---

## Limitações e armadilhas

- **Caminhos absolutos quebrados nas configs atuais**: `config-lora.toml`/`config-dataset.toml` apontam para `codigo_scripts/treino/...` e `codigo_scripts/dataset/treino/imagens`, mas o layout real hoje é `codigo_scripts/stable-diffusion/treino/...` e `stable-diffusion/dataset/treino/imagens` (o treino original usava um symlink/estrutura antiga). **Atualize os caminhos antes de rodar de novo.**
- **Trigger vazada**: se `keep_tokens != 1` a trigger vira tag normal; com `shuffle_caption` sem `keep_tokens` a identidade degrada.
- **Balanceamento por cena** é essencial para não "vazar" o quarto (cena dominante) para as outras — o `montar-treino.py` resolve com `max_por_cena=15`.
- **Brinco/característica marcante**: o filtro de "brinco claro" (prioridade na seleção) garante consistência da marca visual da persona; para Betty definir um trait equivalente.
- **Artefatos entram no dataset**: o WD14 filtra (mãos/olhos/censura/orelias), mas é bom conferir visualmente amostras antes de treinar.
- **Deduplicação**: usa hash perceptual 16-bit; fotos quase idênticas (mesma seed recortada) são deduplicadas por `ah16`, e quase-duplicatas por cena/cluster no script antigo.
- **sem Hires Fix no dataset**: fotos são nativas 1024x1024/832x1216; não upscale no dataset.
- **12 épocas × 33 fotos** é curto p/ identidade forte — valeu para lila_v1 (loss 0.08), mas para uma persona nova talvez precise de mais épocas/repeats ou revisar com teste visual por checkpoint (salvos a cada época).
