# ControlNet — Internals

Versão analisada: **v1.1.455** (`scripts/controlnet_version.py`), repo main = instalação local em `webui/extensions/sd-webui-controlnet` (diff só em `annotator/mediapipe_face/mediapipe_face_common.py` — local envolve `mp.solutions` em try/except — e dirs `annotator/downloads/`, `.git`; local tem `models/put_controlnet_models_here.txt`).

## Objetivo

Injetar **condições espaciais (hints)** no UNet do Stable Diffusion para controlar pose, profundidade, bordas, inpaint, etc. Funciona por **hijack completo do `model.forward` do UNet**: o forward hackeado roda o UNet manualmente e soma os embeddings do ControlNet/T2I-Adapter nos pontos certos do encoder/decoder, com suporte a multiplos units, SD1/SD2/SDXL, Hires Fix, inpaint e uma família de modelos (ControlNet, ControlLoRA, ControlNetUnion, T2I-Adapter, IPAdapter, PuLID, InstantID, ReVision, SparseCtrl, Controlllite, reference/adain).

## Conceitos-chave

- **Script `AlwaysVisible`** (controlnet.py:322-323): `show()` → `scripts.AlwaysVisible`; roda em txt2img e img2img. A instância é criada **duas vezes** (uma por aba), com `self.is_img2img` setado em `ui()`.
- **Contrato de comunicação** (internal_controlnet/external_code.py): a interface entre ControlNet e outras extensões/API é o dataclass pydantic **`ControlNetUnit`** (internal_controlnet/args.py:53). Toda extensão que quer controlar o ControlNet injeta unidades em `p.script_args` na posição do script ControlNet (`find_cn_script`, args_from..args_to). `get_all_units_from` (external_code.py:151) extrai das script_args qualquer objeto com os campos do `ControlNetUnit` (dict, dataclass, versão stale, etc.).
- **UnetHook** (hook.py:377): a "classe de rede" que faz o hijack. `hook(model, sd_ldm, control_params, process, ...)` substitui `process.sample` (wrapper `process_sample`), `model.forward` (wrapper `forward_webui`), e opcionalmente `_forward` dos `BasicTransformerBlock`/`BasicTransformerBlockSGM` + `forward` de GroupNorm do middle/input/output blocks (para reference/adain e StyleAlign). `restore()` (hook.py:1067) desfaz tudo e remove o callback de denoiser.
- **Marcação cond/uncond** (hook.py:36-112): `mark_prompt_context` pré-pendencia uma linha de marca no conditioning (`POSITIVE_MARK_TOKEN=1024` / `NEGATIVE_MARK_TOKEN=-1024`); `unmark_prompt_context` lê essa linha no forward, produz `cond_mark` (batch bool), `current_uc_indices`/`current_c_indices` e limpa `StableDiffusionProcessing.cached_c/cached_uc`. Sem marca, cai num backend de fallback (sem warning pois `disable_controlnet_prompt_warning=True`).
- **`ControlParams`** (hook.py:162-242): struct por unit com `control_model`, `hint_cond`/`hr_hint_cond`, `weight`, `guidance_start/end`, `control_model_type`, `soft_injection`, `cfg_injection`, `advanced_weighting`, `effective_region_mask`, `union_control_types`. `used_hint_cond` é lazily selecionado no forward (LR vs HR por resolução); o setter de `hint_cond` invalida `used_*` a cada mudança (compat com extensões que alteram hint_cond).
- **Configs de modelo por heurística de state_dict** (`controlnet_model_guess.py`): `controlnet_default_config` (SD15: in_channels 4, model_channels 320, num_res_blocks 2, attention_resolutions [1,2,4], transformer_depth [1,1,1,0], channel_mult [1,2,4,4], context_dim 768, num_heads 8), `controlnet_sdxl_config` (adm_in_channels 2816, transformer_depth [0,2,10], channel_mult [1,2,4], context_dim 2048, num_head_channels 64, use_linear_in_transformer), sdxl_mid/small, t2i/t2i_light/t2i_style.
- **`build_model_by_guess`** (controlnet_model_guess.py:121-292): identifica o tipo do modelo só pelos keys do state_dict (ver tabela abaixo) e devolve `ControlModel(model, type)`.
- **Tipos** (enums.py:157-211): `ControlModelType.is_controlnet` (ControlNet, ControlLoRA, InstantID, ControlNetUnion), `allow_context_sharing` (False para IPAdapter/Controlllite — têm input por unit no objeto), `supports_effective_region_mask`.
- **`StableDiffusionVersion`** (enums.py:39-154): `detect_from_model_name` (heurística sd15/sd21/2.1/xl); `transformer_block_num` (16 SD1/11 SDXL); `transformer_ids` mapeia blocos com cross-attn. `is_compatible_with` só barra SDXL vs não-SDXL.
- **ControlNetUnion** (cldm.py:285-347): modelo multi-tarefa com `task_embedding` (param por control type), `transformer_layes`, `spatial_ch_projs`, `control_add_embedding`; `union_controlnet_merge` junta hints de tipos diferentes (ver `ControlNetUnionControlType`, enums.py:281-344, com `int_value` como one-hot implícito).

## Como funciona — Fluxo de execução

### 1. Import / registro (controlnet.py:101, 1401-1405)

`global_state.update_cn_models()` (lista modelos), `batch_hijack.instance.do_hijack()`, `on_ui_settings`, `on_infotext_pasted(Infotext.on_infotext_pasted)`, `on_after_component(ControlNetUiGroup.on_after_component)` (pega componentes do A1111 p/ redimensionar hint conforme sliders de w/h).

### 2. `process()` (controlnet.py:1226-1229)

Se não tem SDXL refiner (`process_has_sdxl_refiner`) → `controlnet_hack(p)` → `controlnet_main_entry(p)`. (Com refiner, o hack roda no `before_process_batch`.)

### 3. `controlnet_main_entry` (controlnet.py:853-1205)

1. `unet = sd_ldm.model.diffusion_model`; restaura `latest_network`; `clear_all_secondary_control_models(unet)` (restaura forwards hijackados de control_lora/lllite/ipadapter).
2. **`get_enabled_units(p)`** (623-660): unidades vêm de `external_code.get_all_units_in_processing` (script_args). Se nenhuma, tenta `parse_remote_call` (486-508, lê atributos legados `p.control_net_*` da API antiga, só se `control_net_allow_script_control`). `unfold_merged` (624-643): unidade com `InputMode.MERGE` vira N unidades (peso/n), exceto quando o preprocessador aceita múltiplas entradas (ipadapter). Escreve infotext dos units.
3. Sem units e sem StyleAlign → `latest_network=None` e retorna.
4. Cache de modelos: se `p.sd_model.sd_model_hash != latest_model_hash` → `clear_control_model_cache`. `control_net_model_cache_size` (default 2) controla o `model_cache` (OrderedDict); `ControlModel` é devolvido compartilhado, ou **shallow-copy** (`ControlModel(copy(model), type)`) quando `not allow_context_sharing` (IPAdapter/Controlllite).
5. `Preprocessor.unload_unused` (supported_preprocessor.py:181-190): descarrega modelos de preprocessadores não usados nesta geração.
6. **Por unit** (897-1143):
   - `check_sd_version_compatible` (804-827): module `revision*` só SDXL; modelo CN incompatível com SD ativo → exceção.
   - `inpaint_only` em img2img com `p.image_mask` → fallback para module `inpaint` (evita duplicar inpaint do A1111).
   - Preprocessor por `unit.module`. Se `do_not_need_model`: `model_net=None`, tipo = `AttentionInjection` (reference*) ou `ReVision` (revision*). Senão `load_control_model` → `build_model_by_guess`; `reset()`; **fp8** se `devices.fp8` e tipo ControlNet (Convs/Linears → float8_e4m3fn); ControlLoRA → `bind_control_lora(unet, ...)`.
   - **`get_control(p, unit, idx, type, preprocessor)`** (193-292):
     - `choose_input_image` (663-746): prioridade — `p.image_control` (legado batch), `p.control_net_input_image` (legado), `unit.get_input_images_rgba()` (API/UI, lista de RGBA), `p.init_images` (img2img A1111, com resize_mode herdado e máscara A1111 concatenada se `is_inpaint`). RGBA: alpha transparente → RGB; alpha só bordas → "canvas scribble" (`HWC3(alpha)`).
     - `try_crop_image_with_a1111_mask` (749-801): se img2img "Only masked" (`inpaint_full_res`) + script de upscale ou `inpaint_crop_input_image` → recorta pelo crop_region da máscara A1111.
     - `pixel_perfect` → `pixel_perfect_resolution` (external_code.py:67-115, fórmula de estimativa preservando aspect ratio).
     - `set_numpy_seed` (150-176): seed = (seed+subseed)&0xFFFFFFFF para reprodutibilidade (shuffle usa numpy random).
     - `preprocess_input_image` → `preprocessor.cached_call` (cache LRU por ndarray, `controlnet_preprocessor_cache_size`; supported_preprocessor.py:207-211). Resultado `value` + `display_images`. Para Hires: gera `hr_control` com `detectmap_proc` em hr_y/hr_x.
     - `T2I_StyleAdapter` → `control['last_hidden_state']`; `ReVision` → `control['image_embeds']`.
     - **`detectmap_proc`** (511-620): resize do control map com `high_quality_resize` (lvmin): detecta binário/one-pixel-edge (erode/dilate + `nake_nms` + `lvmin_thin`), usa INTER_NEAREST para <200 cores, INTER_AREA encolher, INTER_CUBIC crescer; trata modo 3 ResizeMode (RESIZE direto; OUTER_FIT preenche bordas com cor mediana das bordas da imagem; INNER_FIT recorta central). Devolve `(tensor, ndarray)`.
   - Monta `ControlParams` (1034-1056): `soft_injection = control_mode != BALANCED`, `cfg_injection = control_mode == CONTROL`, `hr_option`, `effective_region_mask` (1 canal), `union_control_types`.
   - **Post-processors por módulo** (1059-1141): `inpaint_only` → dilata+blur sigma do canal alpha, blend `m*x + (1-m)*raw` no resultado; `recolor_luminance` → troca canal L do LAB; `recolor_intensity` → troca canal V do HSV; `+lama` → VAE-encode do hint (latent usado como ruído inicial via `HackedImageRNG`).
7. **Hooking por tipo** (1147-1197): IPAdapter → `param.control_model.hook(...)` (com `advanced_weighting` por bloco, `pulid_mode` Fidelity/Style); Controlllite → `hook(...)`; InstantID → usa `control_context_override` (image_emb do IPAdapter da unit anterior, que deve precedê-lo).
8. **`self.latest_network = UnetHook(lowvram=any(unit.low_vram))`; `hook(model=unet, ...)`** (1199-1202) com `batch_option_uint_separate`/`batch_option_style_align`.

### 4. `UnetHook.hook` (hook.py:449-1065)

- `process.sample` → `process_sample` (458-470): marca cond/uncond (`mark_prompt_context`) e chama `process.sample_before_CN_hack` (salvo na primeira vez).
- `model.forward` → `forward_webui` (897-908) → `forward` (472-890). `outer.original_forward = model.forward` (usado p/ reference e restore).
- SDXL: `register_schedule(sd_ldm)` (setup de betas no modelo) + `revision_q_sampler`.
- Se `need_attention_hijack` (algum AttentionInjection) ou `style_align`: hooka `_forward` dos `BasicTransformerBlock(SGM)` (hacked_basic_transformer_inner_forward, 910-954) e `forward` do GroupNorm do middle + blocos selecionados (hacked_group_norm_forward, 956-984), com pesos `attn_weight`/`gn_weight` decrescentes ao longo do UNet.
- `on_cfg_denoiser(guidance_schedule_handler)` (439-447): marca `guidance_stopped` por percentual de step.

### 5. `forward` hackeado (hook.py:472-890) — o coração

1. `unmark_prompt_context(context)` → `cond_mark`, `current_uc_indices`, `current_c_indices`.
2. **ReVision** (SDXL): `y[:, :1280]` = soma ponderada dos `vision_hint_count` (q_sample dos image_embeds). `ignore_prompt`/prompt vazio → zera `context`.
3. **Hires**: escolhe `used_hint_cond` entre `hint_cond`/`hr_hint_cond` comparando resolução do x atual (`abs(h-h_lr) < abs(h-h_hr)`). `disabled_by_hr_option` (221-230) para Low/High-only.
4. **VAE encode** de `used_hint_cond_latent` (só AttentionInjection/colorfix/inpaint_only) via `call_vae_using_process` (393-437) com `TorchCache` por hash (guarda no `p.controlnet_vae_cache`), retry em fp32 se NaN (mensagem sobre `--no-half-vae`).
5. **VRAM**: `aggressive_lowvram` (SDXL+lowvram), `fullvram` ou `.to(controlnet device)`.
6. **T2I_StyleAdapter**: concatena embedding no `context`.
7. **ControlNet/T2I_Adapter** (577-688):
   - `x_in = x` (workaround inpaint: `x.shape[1] == 9` e modelo não-inpaint → usa só 4 canais, marca `require_inpaint_hijack`).
   - Hint RGBA (4ch): protocolo inpaint `hint = c*(1-m) - m` (607-611).
   - `control = param.control_model(x=x_in, hint, timesteps, context, y, control_type)` — para Union passa `control_type` = lista de ints.
   - **Escalas**: SD15 → 13, SDXL → 10 (SD15 CN: `weight * 0.825**(12-i)`, soft injection no Hires; T2I: `weight * (0.25, 0.62, 0.825, 1.0)`); `advanced_weighting` substitui (e avisa que sobrescreve soft_injection); `cfg_injection`/`global_average_pooling` → multiplica por `cond_mark`.
   - `apply_effective_region_mask`; `global_average_pooling` → `torch.mean(keepdim=True)`.
   - **Acumula** em `total_controlnet_embedding[13]`/`total_t2i_adapter_embedding[4]`. Com `batch_option_uint_separate`: zera as posições de batch de outras units (padrão "cada unit para cada imagem").
8. **Inpaint hijack** (691-708): se x 9ch e hint RGBA → `masked_latent` (VAE do RGB com máscara) + `mask_latent` (maxpool 8x8) concatenados ao x.
9. **VRAM offload** p/ lowvram; fix medvram (`outer.sd_ldm.model()`).
10. **Reference/AdaIn** (735-794): roda `outer.original_forward` no `ref_xt = predict_q_sample(...)` com AutoMachine Write (style banks), depois executa o forward real. `current_style_fidelity` = `threshold_a` (SDXL: `**3.0`); `reference_only`→attention, `reference_adain`→groupnorm. cfg_injection→fidelity 1.0; soft_injection/Hires→0.0.
11. **U-Net encoder manual** (796-819): `timestep_embedding` + `time_embed` (+`label_emb(y)` SDXL), itera `input_blocks`; nos índices `t2i_injection = [2,5,8,11]` (SD1) / `[3,5,8]` (SDXL) faz `aligned_adding(h, t2i.pop(0))`. `aligned_adding` (245-265): soma com resize nearest e alinhamento de canais quando `require_channel_inpaint_hijack`.
12. **Middle** (821-825): `aligned_adding(h, total_controlnet_embedding.pop())` + t2i restante (SDXL).
13. **Decoder** (827-831): concat `h + aligned_adding(hs.pop(), controlnet.pop())` por output_block.
14. **Post-process colorfix** (838-864): `x0_prd = predict_start_from_noise`; `x0 = x0_prd - blur(x0_prd,k) + blur(x0_origin,k)`; `+sharp` usa threshold_b; `h = eps_prd*w + h*(1-w)`.
15. **Post-process inpaint_only** (867-888): blend `x0_prd*mask + x0_origin*(1-mask)` com mask maxpool (10,10)/(8,8).

### 6. Lifecycle pós-gênese

- `before_process_batch` (1231-1239): aplica `HackedImageRNG` (ruído inicial = latent do hint `+lama`, hook.py:115-130); com SDXL refiner roda o hack aqui.
- `postprocess_batch` (1241-1246): aplica `self.post_processors` às imagens do batch.
- `postprocess` (1248-1308): limpa secundários, `unbind_control_lora`, restaura network, autosave detectmaps (`control_net_detectmap_autosaving`), anexa detectmaps ao output (`control_net_no_detectmap`), `gc.collect()` + `devices.torch_gc()`.
- `batch_tab_process/each/postprocess_each/postprocess` (1310-1355): batch tab do A1111 — alimenta `unit.batch_images`, `loopback` (usa imagem anterior), limpa estado.

## Detection de modelo (build_model_by_guess, controlnet_model_guess.py:121-292)

| Chave no state_dict | Tipo | Config |
|---|---|---|
| `lora_controlnet` | ControlLoRA | default/sdxl; `hint_channels` do state |
| `down_blocks.0.motion_modules...` | SparseCtrl | rgb (`use_simplified_condition_embedding`, 5ch) ou scribble (4ch) |
| `controlnet_cond_embedding.conv_in.weight` | diffusers CN | converte prefixo |
| `adapter.body.0.resnets...` | T2I diffusers | reescreve prefixos |
| `image_proj.*` + `ip_adapter.*` | IPAdapter (safetensors) | reordena keys |
| `input_hint_block.0.weight` (sem `label_emb`) | ControlNet SD15 | default_config |
| `input_hint_block.0.weight` (+`label_emb`, `input_blocks.8.1.transformer_blocks.9`) | ControlNet SDXL full | sdxl_config |
| idem com `...0.norm3` | ControlNet SDXL mid | sdxl_mid_config |
| idem sem | ControlNet SDXL small | sdxl_small_config |
| `control_add_embedding.linear_1.bias` | **ControlNetUnion** | num_control_type do `task_embedding` |
| `instant_id` no path | InstantID | sdxl |
| `difference` key | CN "difference" | soma ao unet state_dict |
| `conv_in.weight` | T2I_Adapter | canais do state (`is_sdxl = cin==256 or 768`) |
| `style_embedding` | T2I_StyleAdapter | t2i_style |
| `body.0.in_conv.weight` | Adapter_light | t2i_light |
| `ip_adapter` | IPAdapter | `PlugableIPAdapter` |
| `lllite` em key | Controlllite | `PlugableControlLLLite` |

## API REST (scripts/api.py:49-234)

- `GET /controlnet/version` → api_version (3). `GET /controlnet/model_list` (refresh via `update`), `GET /controlnet/module_list` (+ module_detail com sliders), `GET /controlnet/control_types` (agrupa preprocessors/modelos por tag), `GET /controlnet/settings` (unit_count).
- `POST /controlnet/detect` (99-200): roda preprocessor sobre imagens base64 (`controlnet_masks` se `requires_mask`), retorna imagens ou tensores (torch.save→base64) + poses openpose JSON. Bloqueia clip_vision/revision/ip-adapter-auto.
- `POST /controlnet/render_openpose_json` (213-234): renderiza poses para imagem.
- Via API normal `/sdapi/v1/txt2img|img2img`: passar `alwayson_scripts: {ControlNet: {args: [unit, ...]}}` — `get_all_units_from` extrai das script_args. `ipadapter_input` aceita base64 de tensor.

## ControlNetUnit (internal_controlnet/args.py:53-482)

- Campos principais: `enabled`, `module`, `model`, `weight` (0-2), `image` (dict `{image, mask}` | listas | base64 | ndarray), `resize_mode`, `low_vram`, `processor_res`, `threshold_a/b`, `guidance_start/end` (0-1), `pixel_perfect`, `control_mode` (Balanced/Prompt/Control), `inpaint_crop_input_image`, `hr_option` (Both/Low/High), `save_detected_map`, `advanced_weighting` (13 SD1/10 SDXL/11 IPAdapter — desliga soft_injection), `effective_region_mask` (base64|ndarray), `pulid_mode`, `union_control_type`, `ipadapter_input`, `mask`, campos AnimateDiff.
- **Aliases legados** (319-348): `guidance→guidance_end`, `lowvram→low_vram`, `input_image→image`, `mask_image→mask` (compat Forge). `extra=ignore` aceita campos extras.
- Validators: `module`/`model` validados contra registros; `processor_res/threshold_a/b` negativos → default do preprocessor (119-149); `guidance_start<=guidance_end`.
- `get_input_images_rgba` (350-418): normaliza TODOS os formatos de imagem/máscara para lista de `[H,W,4]` (mask alpha).
- Infotext: `infotext_fields()` (434-453) = module, model, weight, resize_mode, processor_res, threshold_a, threshold_b, guidance_start, guidance_end, pixel_perfect, control_mode; serialize/parse round-trip.

## Settings globais (`control_net*`, controlnet.py:1358-1398)

| Chave | Default | Descrição |
|---|---|---|
| `control_net_detectedmap_dir` | `detected_maps` | dir autosave detectmaps |
| `control_net_models_path` | "" | dir extra de modelos |
| `control_net_modules_path` | "" | dir de annotators (override CLI) |
| `control_net_unit_count` | 3 (1-10) | nº de units (reload UI) |
| `control_net_model_cache_size` | 2 (1-10) | cache de modelos CN |
| `control_net_inpaint_blur_sigma` | 7 | blur da máscara inpaint |
| `control_net_no_detectmap` | False | não anexar detectmap ao output |
| `control_net_detectmap_autosaving` | False | autosave detectmaps |
| `control_net_allow_script_control` | False | permitir `p.control_net_*` remotos |
| `control_net_sync_field_args` | True | infotext dos units |
| `controlnet_show_batch_images_in_ui` | False | galeria batch |
| `controlnet_increment_seed_during_batch` | False | incrementa seed por iteração batch |
| `controlnet_disable_openpose_edit` / `_photopea_edit` / `_photopea_warning` | False | editors |
| `controlnet_ignore_noninpaint_mask` | False | ignorar alpha fora de inpaint |
| `controlnet_clip_detector_on_cpu` | False | CLIP preprocessor na CPU |
| `controlnet_control_type_dropdown` | False | control type como dropdown (reload) |
| `controlnet_preprocessor_cache_size` | 0 | cache de preprocessors (CLI) |
| `controlnet_tracemalloc` | False | debug (CLI) |

## UI (controlnet.py:368-405 + controlnet_ui/controlnet_ui_group.py)

- Accordion "ControlNet vX" fechado; se `unit_count>1` → tabs por unit; senão coluna única. Cada tab = `ControlNetUiGroup.render` + `gr.State` (unidade). "Batch Options" accordion (radio `BatchOption` + checkbox StyleAlign).
- `ControlNetUiGroup` (~1374 linhas): selects de módulo/modelo com filtro por `control_types`, sliders de weight/guidance_start/end, radio ControlMode, pixel perfect, preprocessor resolução/thresholds, openpose editor (canvas), photopea, `advanced_weight_control`, t2i_adapter features, ipadapter/pulid, "Control Type" dropdown (union). `A1111Context` (33-95) mapeia componentes do A1111 via `on_after_component` (para redimensionar hint conforme sliders e tabs de inpaint).

## Integração com outras extensões

- **API pública** (`internal_controlnet/external_code.py`): `get_all_units(p)`, `get_all_units_from(args)`, `get_single_unit_from`, `update_cn_script_in_processing`/`update_cn_script`/`update_cn_script_in_place` (injeta units nas script_args em tempo real), `get_models`, `get_modules`, `get_modules_detail`, `find_cn_script`, `resize_mode_from_value`, `pixel_perfect_resolution`, `decode_base64`, `ControlNetUnit` com `cls_*` callables.
- **Contrato com ADetailer**: ADetailer usa `external_code.get_all_units` + `update_cn_script` para ligar ControlNet por denoising stage (ver adetailer-internals.md).
- **ControlLoRA/LLLite/IPAdapter/PuLID**: hooks de forward em modules do UNet (`scripts/controlnet_lora.py`, `controlnet_lllite.py`, `ipadapter/`), limpos em `clear_all_secondary_control_models` (controlnet.py:61-73).
- **AnimateDiff**: campos `animatediff_batch`/`batch_keyframe_idx` no unit; `add_animate_diff_batch_input` (animate_diff/batch.py) e `ad_process_control` (controlnet.py:948-1009) espalham/duplicam controls por keyframe; SparseCtrl cria `create_cond_mask`.
- **SDXL refiner**: hack adiado p/ `before_process_batch` (controlnet.py:1223-1238).
- **xyz_grid**: `xyz_grid_support.py` adiciona eixos (model, preprocessor, weight, guidance, resize, control_mode) ao script.
- **movie2movie** (movie2movie.py): pipeline de vídeo com VAE + denoise frame a frame.
- **Regional Prompter**: a extensão passa conds extras (cnet_ext) concatenadas ao contexto por região — sem hook direto no ControlNet.
- **SD Forge/reForge**: `mask_alias`/`mask_image` e `stable_diffusion_processing` compat (args.py:336-348).

## Ideias reutilizáveis

- **Hijack completo de `model.forward` com execução manual do UNet**: dá controle total sobre onde somar embeddings (encoder/middle/decoder) sem retreinar. Base de "conditioning via feature injection". Custoso p/ compat: precisa replicar encoder/decoder manualmente.
- **Marcador no conditioning (linha de marca ±1024) para distinguir cond/uncond**: truque barato e compatível com qualquer extension que use `process.sample`; evita re-tokenizar.
- **Cache por hash de tensor** (`TorchCache`): evita re-encode do VAE por imagem — útil para qualquer extensão que rode VAE repetidamente.
- **Heurística de arquitetura pelo state_dict** (`build_model_by_guess`): carregar modelo de tipo desconhecido sem metadata — detectar pelo shape/chaves e escolher config.
- **Resize de control map de alta qualidade** (`high_quality_resize` + `nake_nms`/`lvmin_thin`): preservar bordas de 1px e binários ao upscale.
- **Post-process em callback (listas de funções por unit)**: injeta "pós-filtros" (inpaint blend, recolor LAB/HSV) sem tocar no sampler.

## O que NÃO se aplica

- **Forward hackeado assume arquitetura UNet clássica (ldm/openaimodel ou sgm)**; modelos tipo Flux/DiT não têm `input_blocks`/`output_blocks` → incompatível (é por isso que Forge/other UIs divergem).
- **Não usar `reference_*` com controle de peso alto junto a SDXL Hires** — SDXL reduz `style_fidelity**3` e o attention hack é instável em alta res.
- **`advanced_weighting` substitui `soft_injection`** (ControlMode diferente de Balanced é ignorado quando advanced_weighting ativo).
- **IPAdapter/Controlllite não compartilham contexto entre units** (allow_context_sharing=False) — 2 units do mesmo modelo = 2 cópias de modelo.
- **`detect` API bloqueia** clip_vision/revision_clipvision/revision_ignore_prompt/ip-adapter-auto (422).
- **Upscale scripts**: `try_crop_image_with_a1111_mask` depende de keys `extra_generation_params` com "upscale" — frágil, pode mudar.
- **Sem input image + unit habilitada** → erro `controlnet is enabled but no input image is given` (e interrompe batch).

## Referências (código real lido)

- `scripts/controlnet.py` (1405) — update_cn_models (101), prepare_mask (105), set_numpy_seed (150), get_control (193), Script (295), ui (368), load_control_model (413), build_control_model (443), parse_remote_call (486), detectmap_proc (511), get_enabled_units (623), choose_input_image (663), try_crop_image_with_a1111_mask (749), check_sd_version_compatible (804), get_target_dimensions (830), controlnet_main_entry (853), controlnet_hack (1207), process (1226), before_process_batch (1231), postprocess_batch (1241), postprocess (1248), batch_tab_* (1310), on_ui_settings (1358)
- `scripts/hook.py` (1074) — mark/unmark_prompt_context (48/81), HackedImageRNG (115), ControlParams (162), aligned_adding (245), torch_dfs (269), AbstractLowScaleModel (276), call_vae_using_process (393), UnetHook (377), guidance_schedule_handler (439), hook (449), forward (472), hacked_basic_transformer_inner_forward (910), hacked_group_norm_forward (956), restore (1067)
- `scripts/enums.py` (344) — StableDiffusionVersion (39), ControlModelType (157), AutoMachine (215), HiResFixOption (225), InputMode (231), PuLIDMode (242), ControlMode (247), BatchOption (257), ResizeMode (262), ControlNetUnionControlType (281)
- `scripts/cldm.py` (400) — PlugableControlModel (18), ControlNet (63), union_controlnet_merge (314), forward (352)
- `scripts/adapter.py` (372) — PlugableAdapter (47), Adapter (171), StyleAdapter (281), Adapter_light (349)
- `scripts/controlnet_model_guess.py` (292) — configs (20-96), ControlModel (116), build_model_by_guess (121)
- `scripts/external_code.py` (1) → `internal_controlnet/external_code.py` (436) — API pública (26-433)
- `internal_controlnet/args.py` (482) — ControlNetUnit (53), get_input_images_rgba (350), from_dict (420), infotext_fields (434)
- `scripts/api.py` (242) — endpoints REST (49-234)
- `scripts/global_state.py` (157) — cn_models dirs (13-14), update_cn_models (65), get_sd_version (92), select_control_type (114)
- `scripts/supported_preprocessor.py` (243) — PreprocessorParameter (16), Preprocessor (59), cached_call (196), unload (232)
- `scripts/controlnet_ui/controlnet_ui_group.py` (1374) — A1111Context (33), render/registro de componentes
- `scripts/controlnet_version.py` — `version_flag = 'v1.1.455'`

Projeto upstream: github.com/Mikubill/sd-webui-controlnet
