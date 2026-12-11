## Objetivo
Documentar a arquitetura do ControlNet, IP-Adapter, InstantID e PuLID — quatro técnicas de condicionamento visual para Stable Diffusion — com base no código fonte real de cada repositório.

## Conceitos-chave
- **ControlNet**: Cópia treinável do encoder do UNet com `zero_convs` — injeta mapas espaciais (Canny, pose, depth) no decoder
- **IP-Adapter**: Projeta embedding CLIP Vision em tokens injetados no cross-attention do UNet
- **InstantID**: IP-Adapter + ControlNet KPS + face embedding — duplo condicionamento para identidade facial
- **PuLID**: Face embedding + zero-token contrastive alignment — preserva identidade sem perder estilo

## Como funciona

### 1. ControlNet (ControlNet-main/)

**Arquitetura**: `cldm/cldm.py`
```
ControlNet (encoder copia):
  input_hint_block: conv net 7 camadas → processa imagem de condição
  input_blocks: cópia exata do encoder do UNet (congelado no SD original)
  middle_block: cópia exata do middle do UNet
  zero_convs: cada bloco tem zero_module(conv) — começa com pesos ZERO

ControlledUnetModel (decoder modificado):
  Encoder rodado com torch.no_grad() (congelado)
  control.pop() de cada zero_conv → SOMADO aos skip connections do decoder
  only_mid_control: opção de injetar controle só no bloco do meio
```

**Inferência** (gradio_canny2image.py):
```python
cond = {"c_concat": [control], "c_crossattn": [text_emb]}
un_cond = {"c_concat": None if guess_mode else [control], "c_crossattn": [n_prompt_emb]}
```

**Detectores** (annotator/): CannyDetector, OpenposeDetector, DepthDetector, HEDdetector, MLSDdetector, etc.

**Treino** (`tool_add_control.py`): Copia pesos do SD → inicializa zero_convs como zero → treina apenas ControlNet (UNet congelado).

### 2. IP-Adapter (IP-Adapter-main/)

**Arquitetura**: `ip_adapter/ip_adapter.py` + `ip_adapter/attention_processor.py`
```
Imagem → CLIP Vision encoder → embedding 1024-d
  ├─ ImageProjModel: projeção linear → 4 tokens × cross_attention_dim
  └─ Resampler (Perceiver Attention): → 16 tokens × cross_attention_dim
       └─ Injetados via IPAttnProcessor no cross-attention do UNet
```

**5 variantes**: IPAdapter (SD1.5, 4 tok), IPAdapterXL (SDXL, 4 tok), IPAdapterPlus (16 tok), IPAdapterPlusXL (16 tok), IPAdapterFull (full attention)

**Treino**: UNet congelado, CLIP Vision congelado, treina `ImageProjModel` + `IPAttnProcessor.to_kv`. Dropout para CFG: `t_drop_rate=0.05` (texto), `i_drop_rate=0.05` (imagem), `ti_drop_rate=0.05` (ambos).

### 3. InstantID (InstantID-main/)

**Arquitetura**: `pipeline_stable_diffusion_xl_instantid.py`
```
Duplo condicionamento:
  1. ID Embedding: face → insightface (antelopev2) → embedding 512-d
     → Resampler (Perceiver, 4 layers, 20 heads, 16 queries) → 16 tokens
     → IPAttnProcessor no cross-attention do UNet SDXL
  2. Face Keypoints: 5 pontos faciais (olhos, nariz, boca)
     → draw_kps() → imagem skeleton
     → ControlNetModel como condição espacial
```

**Pipeline**: `StableDiffusionXLInstantIDPipeline` estende `StableDiffusionXLControlNetPipeline` do diffusers.
- `load_ip_adapter_instantid()`: carrega `image_proj_model` + substitui attn_processors
- `set_ip_adapter()`: percorre `unet.attn_processors`, substitui por `IPAttnProcessor` nos layers attn2

### 4. PuLID (PuLID-main/)

**Arquitetura**: `pulid/attention_processor.py` + `pulid/encoders.py`
```
Face → EVA02-CLIP → embedding 1280-d
  └─ IDEncoder (SDXL): projeta para 5 tokens 2048-d
  └─ IDFormer (Flux): transformer encoder mais potente
       └─ Injetados via IDAttnProcessor com zero-token contrastive alignment
```

**Inovação — Zero Token Contrastive Alignment**:
```python
NUM_ZERO = 8    # número de zero tokens
ORTHO_v2 = True # projeção ortogonal

# Zero tokens forçam o modelo a distinguir identidade do ruído
# Modo "fidelity": NUM_ZERO=8, ORTHO_v2=True
# Modo "extremely style": NUM_ZERO=16, ORTHO=True
#   → projeção ortogonal separa estilo da identidade
```

Dois pipelines: SDXL (`pipeline.py`) e Flux (`pipeline_flux.py`). No Flux, `PerceiverAttentionCA` é inserido nos blocos do DiT em intervalos regulares (`double_interval=2`, `single_interval=4`).

### Tabela Comparativa
| Característica | ControlNet | IP-Adapter | InstantID | PuLID |
|---|---|---|---|---|
| Propósito | Controle espacial | Image prompting | Identidade facial | Identidade + estilo |
| Base model | SD 1.5 | SD 1.5 / SDXL | SDXL | SDXL-Lightning / Flux |
| Mecanismo | Zero_convs no decoder | CLIP emb → cross-attn | Face emb + IP-Adapter + ControlNet KPS | Face emb + zero-token contrastive |
| # tokens | N/A (mapas) | 4 / 16 | 16 | 5 / variável |
| Treina UNet? | Não | Não | Não | Não (tuning-free) |
| Pesos treinados | Encoder + zero_convs | ImageProj + attn | Resampler + attn | IDEncoder/IDFormer + attn |

## Ideias reutilizáveis para MakaiCode
- **Zero convolution**: Inicializar módulo com pesos ZERO para não degradar o modelo base no início do treino — útil para qualquer técnica de "add-on" que precisa ser treinada separadamente
- **Resampler (Perceiver Attention)**: Comprimir embedding de alta dimensão em poucos tokens — pattern de compressão de informação

## O que NÃO se aplica
- **SD 1.5 vs SDXL vs Flux**: Cada técnica tem variante diferente para cada arquitetura — não confundir os checkpoints
- **Tuning-free**: PuLID não requer treino do UNet, mas requer download de checkpoints específicos (IDEncoder, IDFormer)
- **Insightface**: InstantID e PuLID dependem de `insightface` (antelopev2) para detecção facial — não funciona sem GPU
