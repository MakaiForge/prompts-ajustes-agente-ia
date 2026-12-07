# Forge Couple Internals — Arquitetura Completa

## Objetivo
Documentar a arquitetura interna real do Forge Couple (sd-forge-couple **v7.1.0**, repo `sd-forge-couple-main`; a instalação local usa v6.0.1 — diferenças anotadas ao final) baseada na leitura direta dos fontes, servindo de "manual interno" para entender como o CFG regional é implementado, como as máscaras são criadas, como a divisão horizontal/vertical funciona e como o patch de atenção é injetado no sampler. Complementa `sd-webui/forge-couple-setup.md` (configuração) e `sd-webui/dupla-cfg-regional-reactor.md` (uso em duplas).

Fontes analisadas (repo main v7.1.0):
- `scripts/forge_couple.py` (343 linhas) — script principal + hooks
- `lib_couple/mapping.py` (166) — criação de conds/masks
- `lib_couple/attention_couple.py` (104) — patch do UNet (SD1/SDXL)
- `lib_couple/anima.py` (150) — patch do DiT **Anima** (v7.0.0+)
- `lib_couple/attention_masks.py` (69) — downsampling de máscara (`get_mask`, `get_dit_mask`)
- `lib_couple/tile_funcs.py` (170) — tiles img2img
- `lib_couple/ui_masks.py` (497) — UI de máscaras desenháveis
- `lib_couple/{ui,ui_adv,ui_tile,ui_funcs,adv_presets,settings,gr_version,logging}.py` — UI, presets, settings, versioning

## Conceitos-chave
- **CFG regional**: diferente prompts são aplicados a diferentes regiões da imagem, mas o CFG (classifier-free guidance) roda UMA vez por timestep com atenção modificada — não é "crop e paste", é patch no attention.
- **AttentionCouple**: classe que clona o UNet (`model.clone()`) e injeta dois patches: `attn2_patch` e `attn2_output_patch` (`attention_couple.py:101-102`).
- **Máscara (tensor)**: cada região é um tensor `(1, H, W)` preenchido com peso. As máscaras são NORMALIZADAS por soma: `mask / mask.sum(dim=0, keepdim=True)` (`attention_couple.py:33`).
- **`num_conds`**: número de prompts = `len(kwargs) // 2 + 1` (cond_1..N + mask_1..N → /2) + base_mask (`attention_couple.py:24`).
- **Patch não afeta uncond**: o ramo `cond_or_uncond == 1` (uncond) mantém o fluxo normal; apenas o ramo cond fica regional (`attention_couple.py:62-67`).
- **LCM de tokens**: `lcm_for_list(num_tokens + [k.shape[1]])` garante tamanhos de k/v compatíveis ao repetir conds (`attention_couple.py:50`, `attention_masks.py:42-49`).
- **`_ad_inner`**: quando o ADetailer roda o segundo passo, o Forge Couple se desativa (`forge_couple.py:254`).

## Como funciona — Fluxo de execução

### 1. Hook da UI e cache (`forge_couple.py`)
- `show()` retorna `scripts.AlwaysVisible` (linha 47) — aparece em todo tab.
- `ui()` monta a interface e **cacheia** em `UI_CACHES` por is_img2img (linhas 51-55): `self.get_mask = func`.
- `after_component()` conecta mudanças de `txt2img_width/height` para o preview JS (linhas 59-64).

### 2. Setup (linhas 66-74)
- `setup()` roda apenas em img2img (não txt2img) e chama `calculate_tiles` (só se tile habilitado). Se inválido → `invalidate(p)`.

### 3. before_process — tile img2img (linhas 76-86)
- Para img2img com tiles, a cada chamada incrementa `tile_idx` e seta `p.prompt = self.tiles[self.tile_idx]`. Ou seja, **gera cada tile separadamente** com o prompt correspondente.

### 4. after_extra_networks_activate — parse do prompt (linhas 126-229)
1. Se `_is_tile()` → retorna (prompt já foi manipulado em before_process).
2. Normaliza separator: `\n` literal ou `\t` (linha 150).
3. **Common prompts** (parser `{ }` ou `< >`): `parse_common_prompt` substitui `{chave}:valor` e reutiliza (`forge_couple.py:95-118`).
4. `couples = [chunk.strip() for chunk in prompts.split(separator)]` (linha 166).
5. Validação por modo:
   - **Basic**: precisa de `len(couples) >= 3 - int(background=="None")` (linha 170). Ex.: sem background → 3 linhas; com → 2.
   - **Mask**: `len(couples) == len(mapping) + int(background != "None")` (linha 184).
   - **Advanced**: `validate_mapping` + `len(couples) == len(mapping)` (linhas 198-206).
6. Grava infotext (`p.extra_generation_params`) (linhas 209-225).

### 5. process_before_every_sampling — aplica o patch (linhas 231-321)
```python
WIDTH, HEIGHT = p.width, p.height
IS_HORIZONTAL = direction == "Horizontal"          # linha 260
NO_BACKGROUND = background == "None"

if mode == "Basic":
    TILE_COUNT = LINE_COUNT - int(not NO_BACKGROUND)
    TILE_WEIGHT = 1.25 if NO_BACKGROUND else 1.0    # linha 270
    TILE_SIZE = ((WIDTH if IS_HORIZONTAL else HEIGHT) - 1) // TILE_COUNT + 1

fc_args = basic_mapping(...)                        # ou mask_mapping / advanced_mapping
unet = p.sd_model.forge_objects.unet
base_mask = empty_tensor(HEIGHT, WIDTH)             # zeros (1,H,W)
patched_unet = AttentionCouple.patch_unet(unet, base_mask, fc_args)
p.sd_model.forge_objects.unet = patched_unet        # linha 321
```

### 6. Patch do UNet (attention_couple.py)
- `patch_unet` clona o modelo, empilha máscaras, normaliza, monta conds.
- `attn2_patch` (linhas 42-78): duplica q/k para cada cond e concatena os conds no k/v. Para o ramo uncond, repete k_target sem concat conds.
- `attn2_output_patch` (linhas 81-99): aplica `mask_downsample` ao output e soma (`sum(dim=0)`).

### 7. Cache de componentes de UI (`ui.py`)
- `UI_CACHES` (dict) cacheia por `is_img2img` (linhas 51-55): `self.get_mask` + callback que retorna `CoupleMaskData.get_masks`.
- `after_component()` liga mudanças de `txt2img_width/height` e `img2img_*` ao preview JS (linhas 59-64) — sem isso o preview de máscaras não acompanha a resolução.
- `CoupleDataTransfer` (ui.py:12) sincroniza estado entre as tabs txt2img ↔ img2img:
  - `T2I_ADV_DATA / I2I_ADV_DATA` + `PULL` buttons → `hook_adv()` copia o mapping JSON de uma aba pra outra (linhas 42-48).
  - `T2I_MASK / I2I_MASK` → `hook_mask()` aponta `opposite` mútuo para o botão "Pull from X" funcionar (linhas 53-60).
  - O img2img sempre hooka depois do txt2img ("img2img always happens after txt2img", linhas 151-154, 166-168).

## UI — componentes por modo (`ui.py:67-241`)

### Estrutura geral (por tab t2i/i2i)
```
Accordion "forge_couple_{m}" (open=False)
├── [img2img e tile habilitado] Tab "Regions"
├── Row: enable (checkbox) | disable_hr ("Compatibility") | mode (Radio Basic/Advanced/Mask) | separator (textbox)
├── Group fc_bsc (Basic): direction (H/V) | background (None/First/Last Line) | background_weight (slider 0.1-1.0)
├── Group fc_adv (Advanced): advanced_ui() — tabela de mapeamento + preview
├── Group fc_msk (Mask): CoupleMaskData.mask_ui()
└── Accordion "Common Prompts": common_parser (off/{ }/< >) | def_in_prompt | common_debug
```
- `on_background_change` (linhas 134-142): habilita o slider `background_weight` só quando `background != "None"`.
- `on_mode_change` (linhas 187-194): mostra/oculta os grupos conforme o modo; `mode.change().success()` chama `ForgeCouple.preview` via JS.

### Infotext (linhas 203-218)
Campos mapeados para o PNG info (infotext) — cada um com `do_not_save_to_config = True` e registrado em `script.paste_field_names`:
`forge_couple` (enable), `forge_couple_compatibility`, `forge_couple_mode`, `forge_couple_separator`, `forge_couple_direction`, `forge_couple_background`, `forge_couple_background_weight`, `forge_couple_mapping`, `forge_couple_common_parser`. (Nota: `mapping_paste_field` é o destino do JSON do Advanced.)

### Mask mode — `CoupleMaskData` (`ui_masks.py:12-497`)
- Estado em memória: `self.masks: list[Image]`, `self.weights: list[float]`, `self.selected_index: int`, `self.opposite` (outra aba).
- `mask_ui()` monta: canvas (ForgeCanvas se `is_neo`, senão `gr.Image` color-sketch), botões Save/Load/Override, layers, preview, upload de background/máscara.
- **Escala de cores**: só branco puro vira máscara — `np.where(array == 255, 255, 0)` (linhas 419-421, 457-459). Se o desenho não tiver `getbbox()`, a máscara é rejeitada.
- `_write_weights` (linhas 492-497): pesos são texto CSV escondido (`weights_field`), parseado pra `float`.
- `_generate_preview` (linhas 354-368): empilha as máscaras com cores `COLORS[i % 7]` (red..violet) e alpha 144 para visualização.
- `_parse_resolution` (linhas 274-281): reduz por metade enquanto `w*h > 1024*1024` (evita canvas gigante).
- `get_masks()` retorna `[{"mask": img, "weight": w}, ...]` ou `None` se vazio — consumido por `mask_mapping` no sampling.

### Advanced mode — `advanced_ui` (`ui_adv.py:11-169`)
- Tabela de mapeamento via JS (div `fc_mapping`); o valor real fica em `mapping = gr.JSON(value=DEFAULT_MAPPING, visible=False)`.
- `mapping_paste_field` (textbox oculto): colar JSON → `on_entry` parseia e grava no `mapping` (ui_funcs.py:84-92; falha → `DEFAULT_MAPPING`).
- Preview: `visualize_mapping` (ui_funcs.py:47-81) desenha retângulos coloridos na resolução de preview; `validate_mapping` valida faixas 0-1 e `x2>=x1, y2>=y1` (ui_funcs.py:26-44).
- Botões ToolButton: add row acima/abaixo, delete, carregar imagem de fundo do preview, limpar.

### Presets — `PresetManager` (`adv_presets.py:11-67`)
- Arquivo `presets.json` na raiz da extensão (`PRESET_FILE`, linha 8); criado vazio se não existir.
- `save_preset` (linhas 42-53): grava `{nome: mapping}` via `json.dump`; `delete_preset` (56-67); `get_preset` retorna `gr.update(value=dumps(preset))` para o `mapping_paste_field`.
- Desabilitável via setting `fc_no_presets` (ui_adv.py:115).

## Settings — `settings.py`
| Chave | Default | Efeito |
|---|---|---|
| `fc_do_interrupt` | `True` | Se erro no patch → `shared.state.interrupt()`; se falso, "fail silently" |
| `fc_no_presets` | `False` | Esconde a UI de Presets (needs_reload_ui) |
| `fc_no_tile` | `False` | Remove o modo Tile do img2img (needs_reload_ui) |
| `fc_adv_newline` | `False` | Mantém `\n` literal na tabela Advanced (senão vira quebra de linha real) |

## Tile mode — UI e cálculo (`ui_tile.py:15-108`)
- Inputs: `use_tile`, `debug`, `tile_threshold` (slider 0-1, default 0.75 = "overlap % needed"), `_scale` (default 2.0), `_overlap` (default 64), `tile_replace` (textbox "1boy: 2boys, multiple boys").
- `calculate()` (linhas 64-83): lê a resolução do img2img via `on_after_component` (elem_ids `img2img_width`, `img2img_height`, `img2img_scale_resolution_preview`, linhas 111-122) e computa:
  ```
  new_width  = int(_w * scale);  new_height = int(_h * scale)
  tile_width  = w - overlap;     tile_height = h - overlap
  rows = ceil((new_height - overlap) / tile_height)
  cols = ceil((new_width  - overlap) / tile_width)
  ```
- `tile_args` (6 itens: use_tile, tile_h, tile_v, tile_threshold, tile_replace, debug) são passados pro `before_process`.

## Classes importantes

| Classe | Arquivo | Papel |
|---|---|---|
| `ForgeCouple` | `scripts/forge_couple.py:26` | Script principal (hooks da UI/sampler) |
| `AttentionCouple` | `lib_couple/attention_couple.py:16` | Patch do UNet (attn2 + output) — SD1/SDXL |
| `AttentionCoupleAnima` | `lib_couple/anima.py:13` | Patch do DiT Anima (monkey-patch `SelfCrossAttention.forward`) |
| `CoupleDataTransfer` | `lib_couple/ui.py:12` | Sincroniza estado t2i↔i2i (masks + advanced data) |
| `CoupleMaskData` | `lib_couple/ui_masks.py:12` | Estado e UI das máscaras desenháveis |
| `PresetManager` | `lib_couple/adv_presets.py:11` | CRUD de presets no `presets.json` |
| — | `lib_couple/mapping.py` | `basic_mapping`, `advanced_mapping`, `mask_mapping`, `text2cond`, `empty_tensor`, `b64image2tensor` |
| — | `lib_couple/tile_funcs.py` | `calculate_tiles`, `_prepare_mappings_*`, `_include` |
| — | `lib_couple/attention_masks.py` | `get_mask`, `lcm_for_list`, `repeat_div` |
| — | `lib_couple/ui_funcs.py` | `validate_mapping`, `visualize_mapping`, `DEFAULT_MAPPING` |
| — | `lib_couple/ui_tile.py` | `tile_ui`, `setup_components` (cache de sliders i2i) |
| — | `lib_couple/ui_adv.py` | `advanced_ui` (tabela de mapeamento + presets) |

## Funções importantes

| Função | Local | Descrição |
|---|---|---|
| `after_extra_networks_activate` | `forge_couple.py:126` | Parse prompt + validação + infotext |
| `process_before_every_sampling` | `forge_couple.py:231` | Monta fc_args e injeta UNet patchado |
| `basic_mapping` | `mapping.py:26` | Gera conds + máscaras de faixa (H/V) |
| `advanced_mapping` | `mapping.py:74` | Regiões retangulares custom (x1,x2,y1,y2,w) |
| `mask_mapping` | `mapping.py:121` | Máscaras desenhadas na UI (base64) |
| `text2cond` | `mapping.py:15` | `sd_model.get_learned_conditioning` → tensor |
| `patch_unet` | `attention_couple.py:21` | Clone + patch attn2 + output |
| `get_mask` | `attention_masks.py:19` | Downsample a máscara pro tamanho do latente (nearest) |
| `get_dit_mask` | `attention_masks.py:40` | Downsample pro seq_len do DiT (bilinear + patch_spatial + repeat) |
| `lcm_for_list` | `attention_masks.py:46` | MMC dos comprimentos de tokens |
| `calculate_tiles` | `tile_funcs.py:107` | Gera prompts por tile (img2img) |
| `_include` | `tile_funcs.py:15` | Decide quais regiões cobrem cada tile |

## Algoritmo — máscaras básicas (divisão H/V)

Em `mapping.py:26-71`:
```python
for tile in range(line_count):
    texts = SdConditioning([couples[tile]], False, width, height, None)
    fc_args[f"cond_{tile+1}"] = text2cond(sd_model, texts)

    mask = torch.zeros((height, width))
    if background == "First Line":
        if tile == 0:
            mask = torch.ones((height, width)) * bg_weight   # linha 0 = fundo
        else:
            if is_horizontal:
                mask[:, (tile-1)*tile_size : tile*tile_size] = tile_weight
            else:
                mask[(tile-1)*tile_size : tile*tile_size, :] = tile_weight
    else:
        if is_horizontal:
            mask[:, tile*tile_size : (tile+1)*tile_size] = tile_weight
        else:
            mask[tile*tile_size : (tile+1)*tile_size, :] = tile_weight
    fc_args[f"mask_{tile+1}"] = mask.unsqueeze(0)
```
**Ordem (confirmado na fonte)**: horizontal → colunas da ESQUERDA para a DIREITA (tile 0 = esquerda, `mask[:, 0:tile_size]`); vertical → linhas de CIMA para BAIXO (tile 0 = topo, `mask[0:tile_size, :]`).

**Peso do tile**: `TILE_WEIGHT = 1.25` quando não há background, senão `1.0`. Fundo (First Line) usa `bg_weight = max(0.1, background_weight)`.

## Algoritmo — patch de atenção

Em `attention_couple.py:41-99`:
```python
# attn2_patch: replica q/k para cada cond e concatena conds
num_conds = len(kwargs) // 2 + 1
mask = torch.stack([base_mask] + [kwargs[f"mask_{i}"] for i in range(1, num_conds)])
mask = mask / mask.sum(dim=0, keepdim=True)              # normalização

def attn2_patch(q, k, v, extra_options):
    cond_or_unconds = extra_options["cond_or_uncond"]
    num_chunks = len(cond_or_unconds)
    batch_size = q.shape[0] // num_chunks
    q_chunks = q.chunk(num_chunks); k_chunks = k.chunk(num_chunks)
    lcm_tokens = lcm_for_list(num_tokens + [k.shape[1]])
    conds_tensor = torch.cat([cond.repeat(batch_size, lcm_tokens // num_tokens[i], 1) ...])
    for i, c in enumerate(cond_or_unconds):
        k_target = k_chunks[i].repeat(1, lcm_tokens // k.shape[1], 1)
        if c == 1:  # uncond
            qs.append(q_chunks[i]); ks.append(k_target)
        else:       # cond
            qs.append(q_chunks[i].repeat(num_conds, 1, 1))
            ks.append(torch.cat([k_target, conds_tensor], dim=0))
    return qs, ks, ks

def attn2_output_patch(out, extra_options):
    mask_downsample = get_mask(mask, batch_size, out.shape[1], original_shape)
    for c in cond_or_unconds:
        if c == 1: outputs.append(out[pos:pos+batch_size])
        else:
            masked = (out[pos:pos+num_conds*batch_size] * mask_downsample
                      ).view(num_conds, batch_size, ...).sum(dim=0)
            outputs.append(masked)
    return torch.cat(outputs)
```

**Como funciona na prática**: no ramo cond, o attention é computado com k/v estendidos (k original + conds de cada região). O output de cada região é ponderado pela máscara correspondente e somado — o pixel final em cada posição recebe influência da região que o cobre, com peso da máscara.

## Diagrama de sequência (geração com Forge Couple ativo)

```
UI (txt2img)                    ForgeCouple                mapping.py                attention_couple.py
    │  Generate                      │                         │                          │
    ├─► before_process ─────────────►│  (tiles: p.prompt = tiles[tile_idx])               │
    ├─► after_extra_networks_activate│                         │                          │
    │  ─────────────────────────────►│ parse separator         │                          │
    │                                │ parse common prompts    │                          │
    │                                │ couples = split        │                          │
    │                                │ validar por modo        │                          │
    │                                │ infotext params         │                          │
    ├─► process_before_every_sampling│                         │                          │
    │  ─────────────────────────────►│ IS_HORIZONTAL/weights   │                          │
    │                                ├─► basic_mapping ──────►│ text2cond (learned cond)  │
    │                                │◄─ fc_args ─────────────│ (cond_N, mask_N tensors)  │
    │                                ├─► AttentionCouple.patch_unet(unet, base_mask, fc_args)
    │                                │────────────────────────────────────────────────────►│
    │                                │                                  │ clone + stack mask │
    │                                │                                  │ normalize /sum     │
    │                                │◄───────────────────────────────────────────────────┤
    │                                │ (unet patchado)                                      │
    ├─► sampler (cada timestep) ────►│  attn2_patch (cond: concat k/v; uncond: intacto)    │
    │                                │  attn2_output_patch (mask_downsample * out, sum)     │
    ├─► postprocess (ReActor etc.)   │                         │                          │
```

### Resumo dos momentos de injeção
1. **before_process** → manipula `p.prompt` apenas no modo Tile (img2img).
2. **after_extra_networks_activate** → parseia/valida o prompt e grava infotext; NÃO toca o UNet.
3. **process_before_every_sampling** → monta `fc_args` e troca `p.sd_model.forge_objects.unet` pelo clone patchado (linha 321). Roda UMA vez por sampling (antes do sampler).

**Por que "before_every_sampling" e não "before_process"?** O prompt completo do Forge Couple depende de `after_extra_networks_activate` (que já expandiu extras/LoRAs). O patch do UNet precisa estar pronto antes de cada sampling (incl. hi-res fix, que roda sampling de novo).

## Estruturas de dados
- **`fc_args` (dict)**: `cond_{n}` (list[list[tensor]] de cond) e `mask_{n}` (tensor 1,H,W). `patch_unet` lê `len(kwargs)//2`.
- **mapping (Advanced)**: lista de `[x1, x2, y1, y2, weight]` (frações 0-1) — `advanced_mapping` converte para pixels (`int(width*x1)`, etc.).
- **mapping (Mask)**: lista de dicts `{"mask": base64, "weight": float}` — `b64image2tensor` decodifica e normaliza (0-1).
- **`tiles` (img2img)**: lista de prompts; cada item é `"\n".join([bg] + [prompts[i] para regiões que cobrem o tile])`.

### `advanced_mapping` em detalhe (`mapping.py:74-120`)
- Recebe o `mapping` JSON (ex.: `[[0.0,0.5,0.0,1.0,1.0],[0.5,1.0,0.0,1.0,1.0]]`) e o número de linhas do prompt.
- Valida `len(mapping) == line_count` (uma região por linha do prompt).
- Para cada região: cria cond via `text2cond` e máscara retangular com pixels `(int(width*x1), int(width*x2), int(height*y1), int(height*y2))` preenchida com `weight` (linha: `mask[y1:y2, x1:x2] = weight`).
- **Weight do Advanced ≠ peso do Basic**: aqui cada região tem o SEU weight (último elemento do array), aplicado diretamente na máscara — sem `TILE_WEIGHT` fixo.

### `mask_mapping` em detalhe (`mapping.py:121-164`)
- Entrada: `masks` (list[dict] de `CoupleMaskData.get_masks`) + `line_count`.
- Valida `len(masks) == line_count` e chama `b64image2tensor` por máscara (decodifica base64 → grayscale → NEAREST resize → float32 0-1).
- Cria conds por linha do prompt, e cada máscara vira `fc_args[f"mask_{i}"]` (1,H,W).
- Se `background != "None"`: a primeira linha do prompt é o fundo e a contagem de máscaras desloca (`line_count - 1`).

## Exemplos reais de código (dos fontes)

### Condicionamento com `get_learned_conditioning`
```python
# mapping.py:15-25 (v7.1.0 — agora suporta Anima)
def text2cond(sd_model, texts):
    cond = sd_model.get_learned_conditioning(texts)
    if sd_model.is_sdxl:
        return [[cond["crossattn"]]]
    if sd_model.is_sd1:
        return [[cond]]
    elif sd_model.__class__.__name__ == "Anima":
        return cond                      # DiT: retorna direto, sem "crossattn"
    raise NotImplementedError("Only SD1 / SDXL / Anima are Supported...")
```

### Máscara por imagem desenhada (Mask mode)
```python
# mapping.py:104-118
@torch.no_grad()
def b64image2tensor(img, width, height):
    if isinstance(img, str):
        image_bytes = decode(img)                       # base64 -> bytes
        image = Image.open(bIO(image_bytes)).convert("L")
    else:
        image = img.convert("L")
    if image.size != (width, height):
        image = image.resize((width, height), resample=Image.Resampling.NEAREST)
    image = np.asarray(image, dtype=np.float32) / 255.0
    return torch.from_numpy(image).unsqueeze(0)         # (1,H,W)
```

## Anima Support (v7.0.0+ — NOVO no repo main)

O Forge Couple v7 suporta o **Anima** (modelo DiT, `anima-preview3-base`), não só SD1/SDXL. A ativação é automática via import try/except + checagem do modelo:

```python
# forge_couple.py:22-27
try:
    from lib_couple.anima import AttentionCoupleAnima
except ImportError:
    is_neo = False      # Forge Classic (sem backend.nn.anima)
else:
    is_neo = True       # Forge Neo
```

O patch do DiT é diferente do patch do UNet: em vez de `set_model_attn2_patch`, ele **substitui `SelfCrossAttention.forward`** (classe do `backend.nn.anima`):

```python
# anima.py:17-43
@staticmethod
@torch.inference_mode()
def patch_dit(model, base_mask, width, height, kwargs):
    dit = model.model.diffusion_model
    num_conds = len(kwargs) // 2 + 1
    mask = torch.stack([base_mask] + [kwargs[f"mask_{i}"] for i in range(1, num_conds)], dim=0)
    if mask.sum(dim=0).min().item() <= 0.0:
        logger.error("Mask must be completely filled..."); return None
    mask = mask / mask.sum(dim=0, keepdim=True)
    # conds são PADDED a múltiplo de 512 tokens
    if (dim := math.ceil(c.shape[0] / 512) * 512) > 512:
        c = torch.nn.functional.pad(c, (0, 0, 0, dim - c.shape[0]))
    SelfCrossAttention.couple_orig_forward = SelfCrossAttention.forward
    SelfCrossAttention.forward = couple_forward   # wrapper
    return model
```

**Diferenças-chave do patch DiT** (vs UNet):
- `couple_forward` (anima.py:44-138): patcha **SelfAttention também é preservada** (`if self.is_SelfAttn: return original`) — apenas cross-attention é afetada.
- Contexto também é **padded a múltiplo de 512** e `lcm_tokens` **deve ser 512 ou 1024** (`assert lcm_tokens in (512, 1024), "Your prompt is way too long..."` — anima.py:85). Prompts > 1024 tokens quebram.
- Máscara é reduzida com `get_dit_mask` (bilinear + patch_spatial), não `get_mask` (nearest).

**Unpatch** (anima.py:145-150) — restaura o forward original:
```python
@staticmethod
def unpatch():
    if hasattr(SelfCrossAttention, "couple_orig_forward"):
        if getattr(SelfCrossAttention.forward, "_couple", False):
            SelfCrossAttention.forward = SelfCrossAttention.couple_orig_forward
        del SelfCrossAttention.couple_orig_forward
```
Os hooks `before_hr` (forge_couple.py:98-101) e `before_process_batch` (forge_couple.py:243-245) chamam `AttentionCoupleAnima.unpatch()` quando o modelo é Anima — evita que o patch vaze para o hi-res fix ou gerações seguintes.

**Seleção de patch** (forge_couple.py:333-338):
```python
if is_neo and p.sd_model.model_config.huggingface_repo.endswith("Anima"):
    patched_unet = AttentionCoupleAnima.patch_dit(unet, base_mask, WIDTH, HEIGHT, fc_args)
else:
    patched_unet = AttentionCouple.patch_unet(unet, base_mask, fc_args)
```

### get_dit_mask (attention_masks.py:40-58)
```python
def get_dit_mask(mask, seq_len, w, h, patch_size=2):
    h_p = h // (8 * patch_size)       # latente / 8 / patch
    w_p = w // (8 * patch_size)
    t_p = max(seq_len // (h_p * w_p), 1)
    mask_resized = interpolate(mask, size=(h_p, w_p), mode="bilinear", align_corners=False)
    mask_flattened = mask_resized.view(num_conds, 1, h_p * w_p)
    mask_flattened = mask_flattened.repeat(1, t_p, 1)   # repete p/ cobrir seq_len
    return mask_flattened.view(num_conds, 1, seq_len, 1)
```

### Hashes — versão atual
`VERSION = "7.1.0"` (forge_couple.py:31). CHANGELOG: v7.1.0 (28/Mai/2026) improve compatibility + fix unpatch; v7.0.0 (14/Abr/2026) Anima support; v6.0.0 (26/Dez/2025) refactor, melhora Tile Mode, REMOVEU suporte Flux e A1111. A instalação local do projeto IAS roda v6.0.1 (ver `webui/extensions/sd-forge-couple/`).

## Diferenças v6.0.1 (instalada) vs v7.1.0 (repo main)
| Aspecto | v6.0.1 | v7.1.0 |
|---|---|---|
| Modelos | SD1 + SDXL | SD1 + SDXL + **Anima (DiT)** |
| Patch | só `set_model_attn2_patch` | + monkey-patch `SelfCrossAttention.forward` |
| `text2cond` | só SD1/SDXL | + `Anima` (retorna cond direto) |
| Downsample máscara | `get_mask` (nearest) | + `get_dit_mask` (bilinear + patch) |
| Unpatch | — | `before_hr` + `before_process_batch` chamam `unpatch()` |
| `parse_common_prompt` | `common_parser` por str | brackets `(" ", " ")` split |

### Downsample da máscara para o tamanho do latente
```python
# attention_masks.py:19-39
def get_mask(mask, batch_size, num_tokens, shape):
    width, height = shape[3], shape[2]
    scale = math.ceil(math.log2(math.sqrt(height * width / num_tokens)))
    size = (repeat_div(height, scale), repeat_div(width, scale))
    mask_downsample = interpolate(mask, size=size, mode="nearest")
    mask_downsample = mask_downsample.view(num_conds, num_tokens, 1).repeat_interleave(batch_size, dim=0)
    return mask_downsample
```

### Tiles img2img — detecção de cobertura
```python
# tile_funcs.py:15-39
def _include(x, h, y, v, mappings, threshold):
    tile_width, tile_height = SIZE // h, SIZE // v       # SIZE = 1024
    tile_mask = np.zeros((SIZE, SIZE), dtype=np.uint8)
    tile_mask[y1:y2, x1:x2] = 1
    for i, mask in enumerate(mappings):
        overlap = np.sum((tile_mask == 1) & (mask == 1))
        total = np.sum((mask == 1))
        if (overlap / total) >= threshold:
            include.append(i)
    return include
```
Para cada tile (h×v), o Forge Couple calcula quais regiões (mappings) cobrem o tile acima do threshold e monta o prompt do tile com essas regiões.

### Fluxo de dados do Tile mode (img2img)
```
couple_ui() retorna tile_args [use_tile, tile_h, tile_v, tile_threshold, tile_replace, debug]
    │
    ▼
setup() [forge_couple.py:66-74] — só img2img: se use_tile → calculate_tiles()
    │   calculate_tiles usa tile_replace ("1boy: 2boys") p/ reescrever o subject
    │   e _prepare_mappings_* p/ saber quais regiões ficam em cada tile
    ▼
before_process [76-86]: a cada chamada tile_idx++ e p.prompt = tiles[tile_idx]
    │   → o pipeline gera CADA tile separadamente com seu prompt
    ▼
after_extra_networks_activate: se _is_tile() → return (não re-parseia)
    ▼
process_before_every_sampling: patch do UNet normalmente (1 região = 1 tile)
```
**`tile_replace`** (textbox da UI): substitui termos globais por termo específico do tile — ex. `1boy: 2boys, multiple boys` troca "1boy" por "2boys, multiple boys" no prompt daquele tile, permitindo múltiplos sujeitos sem escrever o prompt completo por tile.

### Common prompts — sintaxe `{ }` e `< >`
Em `forge_couple.py:95-118`, `parse_common_prompt(prompt, parser, keep_defs, defs, debug)`:
- Com parser `{ }`: `"{key}:value"` define o trecho; `"{key}"` reutiliza.
- Com `< >`: idem, usando colchetes angulares (para conflitar menos com prompt de negativos etc.).
- `def_in_prompt` (checkbox "Include Definitions in Prompt"): se falso, remove as definições do prompt final — só os usos ficam.
- As definições são coletadas ANTES do split por separator, então valem para todas as regiões.

**Exemplo**: prompt `{ch}:lila, 1girl, {ch}, ...` + `\n` + `{ch}, 1boy` → com `def_in_prompt=True` vira `lila, 1girl, lila, ...\nlila, 1boy`.

## Diferenças práticas txt2img vs img2img
- **Tile mode**: só existe no img2img (`setup()` só roda em img2img, e o Tab "Tiles" só é montado se `not fc_no_tile` e `is_img2img` — ui.py:75, 220). Em txt2img `tile_args` são 6 × `gr.State(None)` (ui.py:226).
- **Transferência de estado**: masks e advanced mapping são SÓ por aba; `CoupleDataTransfer` + botão "Pull from X" é o mecanismo oficial de copiar de uma aba pra outra (ui.py:42-60). O img2img hooka depois do txt2img, então na primeira geração direta no img2img os campos podem estar vazios até puxar.
- **Mask mode por aba**: cada aba tem seu `CoupleMaskData` independente; `_refresh_resolution` redimensiona as máscaras da aba atual quando W/H muda (ui_masks.py:370-385).
- **O mesmo patch de atenção vale para ambos**: `process_before_every_sampling` roda igual; a única diferença é o que alimenta o prompt/mapping.

## Problemas conhecidos- **Erro dentro de extensão não cancela a geração**: a única forma é `invalidate` → `shared.state.interrupt()` se `fc_do_interrupt` (linhas 120-124). Por padrão pode gerar imagem "suja".
- **Basic exige 3 linhas sem background**: muitos usuários esquecem e recebem "Not Enough Lines in Prompt" (linha 170-174).
- **Máscara precisa cobrir 100% da imagem**: `mask.sum(dim=0).min() <= 0` → erro "Mask must be completely filled" (`attention_couple.py:29-31`). Um pixel sem máscara quebra o patch.
- **Compatibilidade SDXL**: `text2cond` usa `cond["crossattn"]` para SDXL (linha 19). Modelos que não sejam SD1/SDXL/Anima → `NotImplementedError`.
- **Anima: prompt > 1024 tokens**: `assert lcm_tokens in (512, 1024)` (anima.py:85) — prompts muito longos quebram com "Your prompt is way too long...".
- **`fc_do_interrupt`** (`fc_do_interrupt`): se erro no patch → `shared.state.interrupt()`; se falso, "fail silently".
- **ADetailer conflita**: o segundo passe do ADetailer (`_ad_inner`) é ignorado (`forge_couple.py:254`) — o patch não roda no passe do detalhe.
- **`num_chunks` e batch ímpar**: o patch lida com batch ímpar adicionando um vetor vazio (`attention_couple.py:72-76`) — pode adicionar overhead.
- **Tile no img2img pode reordenar regiões**: `calculate_tiles` depende do threshold de cobertura; regiões pequenas podem ser puladas.

## Possíveis otimizações
- **Pré-calcular conds**: `text2cond` chama `get_learned_conditioning` por região a cada sampling. Para prompts fixos, cachear os tensores de cond evita re-encode.
- **Reutilizar máscara base**: `empty_tensor(HEIGHT, WIDTH)` e `fc_args` são recriados a cada `process_before_every_sampling`. Para um pipeline fixo, montar uma vez.
- **`mask.sum(dim=0).min()`**: checagem O(H*W*num_conds) por sampling; ok para 1024², mas para resoluções maiores pode custar.
- **Batch ímpar**: evitar gerar com batch ímpar (o zero-padding é desperdício).
- **`model.clone()`** (`attention_couple.py:22`): clone completo do UNet por sampling. Em Forge é barato (lazy clone), mas em pipeline próprio, avaliar reuso.

## Ideias reutilizáveis para MakaiCode / projetos externos
- **Regional Attention via patch**: em vez de recortar/cropar, patchear o attention (extensível a qualquer Diffusers). Conceito central do Forge Couple.
- **Normalização por soma de máscaras**: garante cobertura total com pesos proporcionais.
- **Common prompts**: sintaxe `{chave}:valor` para reaproveitar segmentos do prompt entre regiões (`forge_couple.py:95-118`).
- **Cache de UI por contexto** (`UI_CACHES`): construir componentes Gradio uma vez, reutilizar.
- **Tiles com overlap por threshold**: decidir quais regiões entram em cada tile com base em porcentagem de cobertura.

## O que NÃO se aplica
- **Forge Couple NÃO faz composição de imagem**: é um patch de atenção no UNet durante a geração. Não confundir com inpaint/outpainting.
- **Não confie no face_index para dupla vertical**: o Forge Couple só divide a atenção; o ReActor que define o índice. Para vertical use recorte-região (ver `dupla-cfg-regional-reactor.md`).
- **`TILE_WEIGHT=1.25`** é específico do modo Basic sem background; não replicar em outros modos.
- **Config de máscara desenhada (Mask mode)**: a UI `ui_masks.py` gera base64 de máscaras; reutilizar esse formato requer consistência de resolução (a máscara é redimensionada com NEAREST para HxW).
- **Só funciona em Forge (patched UNet)**: o `forge_objects` é específico do Forge. Não portável para A1111 vanilla sem adaptação. (Nota: v6.0.0+ removeu o suporte A1111 e Flux do repo — só SD1/SDXL/Anima em Forge Classic/Neo.)
