# ADetailer — Manual Interno Completo (fontes: adetailer-main)

## Objetivo
Documentar em profundidade o funcionamento do ADetailer (After Detailer) lendo os fontes reais: arquitetura do script principal, pipeline de detecção→máscara→inpainting, todos os parâmetros do `ADetailerArgs`, tokens avançados, integração com ControlNet, API REST, XYZ Grid e integração com img2img. Complementa `sd-webui/adetailer-pipeline.md` (configuração dos 3 tabs usados no projeto IAS) e `ai-image-gen/adetailer-prompt-syntax.md` (sintaxe `[SEP]`) — aqui o foco é o FUNCIONAMENTO INTERNO.

## Conceitos-chave
- **AlwaysVisible script**: `show()` retorna `scripts.AlwaysVisible` (scripts/!adetailer.py:119) — roda em TODAS as gerações sem precisar selecionar no dropdown.
- **Hooks**: `process()` (pré-geração, monta extra params) e `postprocess_image()` (pós-geração, faz a detecção + inpainting). Ver `need_call_process`/`need_call_postprocess` de `aaaaaa/p_method.py`.
- **3 passos** (README): 1) gerar imagem base, 2) detectar objeto com YOLO/MediaPipe e criar máscara, 3) inpaint usando imagem+máscara.
- **Detecção**: YOLOv8 (ultralytics) para faces/mãos/pessoas; MediaPipe para faces/mesh. Bounding boxes → máscaras (diretas de segmentação ou retângulos).
- **Inpainting**: roda `StableDiffusionProcessingImg2Img` interno com a máscara, prompts dedicados, denoise dedicado, e "Inpaint only masked" (full res + padding).
- **Múltiplos tabs** (`ad_max_models`, default 4): cada tab roda SEQUENCIALMENTE, cada um com seu modelo/prompt/máscara. O resultado de um tab vira entrada do próximo.
- **Tokens**: `[SEP]` (separar prompts por objeto detectado), `[SKIP]` (pular objeto), `[PROMPT]` (inserir prompt original). Split por regex `\s*\[SEP\]\s*` (!adetailer.py:297).

## Como funciona

### Pipeline completo (postprocess_image → _postprocess_image_inner, !adetailer.py:896-893)
```python
# postprocess_image (chamado pelo WebUI após cada imagem)
pp.image = self.get_i2i_init_image(p, pp)   # skip_img2img → usa init_images[0]; senão a imagem atual
arg_list = self.get_args(p, *args_)          # converte dicts → ADetailerArgs (1 por tab)

for n, args in enumerate(arg_list):
    is_processed |= self._postprocess_image_inner(p, pp, args, n=n)
    # cada tab roda em sequência; o resultado alimenta o próximo
```

```python
# _postprocess_image_inner (o coração, !adetailer.py:804-893)
i2i = self.get_i2i_p(p, args, pp.image)      # monta objeto img2img
ad_prompts, ad_negatives = self.get_prompt(p, args)

# 1. DETECÇÃO
if args.is_mediapipe():
    pred = mediapipe_predict(args.ad_model, pp.image, args.ad_confidence)
else:
    ad_model = self.get_ad_model(args.ad_model)          # resolve path do modelo
    pred = ultralytics_predict(ad_model, image=pp.image, confidence=args.ad_confidence,
                               device=self.ultralytics_device, classes=args.ad_model_classes)
# pred: PredictOutput(bboxes, masks, confidences, preview)
# Se pred.preview is None → nada detectado → retorna False

# 2. PRÉ-PROCESSAMENTO DA MÁSCARA
masks = self.pred_preprocessing(p, pred, args)
#  → filter_by_ratio (min/max ratio da área)
#  → filter_k_by (top k maiores/mais confiantes)
#  → sort_bboxes (ordem)
#  → mask_preprocess (offset x/y → dilate/erode → merge/invert)

# 3. INPAINTING (1 por máscara detectada)
p2 = copy(i2i)
for j in range(steps):
    p2.image_mask = masks[j]
    p2.init_images[0] = ...
    self.i2i_prompts_replace(p2, ad_prompts, ad_negatives, j)  # prompt do objeto j
    if re.match(r"^\s*\[SKIP\]\s*$", p2.prompt): continue       # token [SKIP]
    self.fix_p2(p, p2, pp, args, pred, j)                       # seed, denoise dinâmico, crop otimizado
    processed = process_images(p2)                              # RODA a geração img2img
    p2.init_images = [processed.images[0]]                      # resultado vira entrada do próximo objeto
pp.image = processed.images[0]                                  # imagem final do tab
```

### Detecção YOLO (adetailer/ultralytics.py:18-49)
```python
model = YOLO(model_path)
apply_classes(model, model_path, classes)     # só YOLO World: model.set_classes([...])
pred = model(image, conf=confidence, device=device)
bboxes = pred[0].boxes.xyxy.cpu().numpy()      # [x1,y1,x2,y2]
if pred[0].masks is None:                      # modelo de bbox puro
    masks = create_mask_from_bbox(bboxes, image.size)   # retângulos brancos
else:                                          # modelo de segmentação (seg.pt)
    masks = mask_to_pil(pred[0].masks.data, image.size) # máscara precisa
confidences = pred[0].boxes.conf...            # scores
preview = pred[0].plot()                       # imagem anotada (caixas)
```
Modelos: `face_yolov8{n,s}.pt`, `hand_yolov8n.pt`, `person_yolov8{n,s}-seg.pt` do HuggingFace `Bingsu/adetailer` (common.py:16,91-98). Modelos locais em `models/adetailer/` (scan recursivo de `.pt`, common.py:54-57). Qualquer `.pt` ultralytics (bbox ou seg) pode ser colocado lá.

### Detecção MediaPipe (adetailer/mediapipe.py)
- `mediapipe_face_short`/`mediapipe_face_full`: FaceDetection (model_selection 0/1), máscara = bbox retangular
- `mediapipe_face_mesh`: FaceMesh, máscara = polígono convexHull dos 468 landmarks
- `mediapipe_face_mesh_eyes_only`: máscara = 2 polígonos (olhos esquerdo+direito) — útil para olhos
- Confiança fixa em 1.0 para mesh (desconhecida)
- MediaPipe roda na CPU (não usa GPU)

### Parâmetros do ADetailerArgs (adetailer/args.py:56-99) — os que importam na prática
| Campo | Default | Papel |
|---|---|---|
| `ad_model` | "None" | Modelo de detecção ("None" = tab desabilitado) |
| `ad_prompt` / `ad_negative_prompt` | "" | Prompts do inpainting; vazio = usa o prompt original (`[PROMPT]` equivale) |
| `ad_confidence` | 0.3 | Threshold de confiança da detecção |
| `ad_mask_filter_method` | "Area" | "Area" ou "Confidence" para escolher top-k |
| `ad_mask_k` | 0 | Top-k objetos (0 = todos) |
| `ad_mask_min_ratio` / `ad_mask_max_ratio` | 0.0 / 1.0 | Filtro por fração da área da imagem (recomendado min 0.01 p/ excluir objetos de fundo) |
| `ad_dilate_erode` | 4 | Kernel de dilatação(+)/erosão(−) da máscara |
| `ad_x_offset` / `ad_y_offset` | 0 | Deslocamento da máscara |
| `ad_mask_merge_invert` | "None" | "None"/"Merge"/"Merge and Invert" |
| `ad_mask_blur` | 4 | Blur da máscara no inpainting |
| `ad_denoising_strength` | 0.4 | Denoise do inpainting (o mais crítico) |
| `ad_inpaint_only_masked` | True | "Inpaint full res" — só a área mascarada com padding |
| `ad_inpaint_only_masked_padding` | 32 | Padding (px) ao redor da máscara |
| `ad_use_inpaint_width_height` | False | Usar resolução própria p/ o inpainting |
| `ad_use_steps/cfg_scale/checkpoint/vae/sampler/noise_multiplier/clip_skip` | False | Usar valores separados por tab |
| `ad_restore_face` | False | Face restoration (CodeFormer/GFPGAN) pós-inpaint |
| `ad_controlnet_model` | "None" | Modelo ControlNet p/ o inpainting (inpaint/scribble/lineart/openpose/tile/depth); "Passthrough" = usa config externa |

Nota: o parse da API aceita os campos com nomes do JSON da UI (ex.: "ADetailer model", "ADetailer denoising strength") — é o que o `alwayson_scripts["ADetailer"]` do payload recebe.

### get_i2i_p — montagem do processo img2img (!adetailer.py:498-565)
- `denoising_strength=args.ad_denoising_strength`
- `mask_blur=args.ad_mask_blur`
- `inpainting_fill=1` (preencher com ruído? na prática = original)
- `inpaint_full_res=args.ad_inpaint_only_masked` (True → full res com padding)
- `inpaint_full_res_padding=args.ad_inpaint_only_masked_padding`
- `batch_size=1, n_iter=1` — 1 imagem por vez
- `do_not_save_samples=True` — salva só a imagem final via save_image
- `i2i._ad_disabled = True`, `i2i._ad_inner = True` — evita recursão (não re-roda ADetailer dentro do inpainting)
- Herda seed, sampler, steps, cfg do processo pai (ou usa separados por tab)
- `script_filter()`: aplica apenas scripts selecionados (`ad_script_names`, default: dynamic_prompting, wildcard_recursive, wildcards, lora_block_weight, negpip, soft_inpainting, hypertile_script) — evita scripts pesados no inpainting
- `disable_controlnet_units()`: desliga unidades ControlNet externas se o tab ADetailer tiver ControlNet próprio

### fix_p2 — ajustes por objeto (!adetailer.py:751-768)
- Seed por tab: `seed + i` (ou mesma seed se `ad_same_seed_for_each_tab`)
- **Denoise dinâmico** (`ad_dynamic_denoise_power`): `denoise_modifier = (1 - bbox_area/image_area) ** power` — áreas pequenas recebem MAIS denoise (opts.py:11-32). Power 0 = desabilitado; 1 = linear; 2-4 recomendado.
- **Crop otimizado** (`ad_match_inpaint_bbox_size`): ajusta a resolução do inpaint ao bbox
  - `Strict (SDXL only)`: escolhe entre as 9 resoluções SDXL de treino (1024², 1152×896, ...) a que melhor casa com o aspect do bbox (opts.py:36-72)
  - `Free`: escala para max(inpaint_w, inpaint_h) preservando aspect do bbox, arredondando múltiplo de 8 (opts.py:74-98)

### Tokens avançados (get_prompt → _get_prompt, !adetailer.py:289-328)
```python
prompts = re.split(r"\s*\[SEP\]\s*", ad_prompt)   # divide em prompts por objeto
# prompt vazio → usa o prompt original (blank_replacement)
# "[PROMPT]" → substituído pelo prompt original
# Mais objetos que prompts → último prompt é reutilizado
```
Aplicação por objeto: `i2i_prompts_replace` pega `prompts[min(j, len-1)]` (j = índice do objeto). Ordem dos objetos é arbitrária por padrão — use `Sort bboxes by = Position (left to right)` (ad_bbox_sortby) para ordem consistente (esq→dir), essencial para multi-personagem com `[SEP]`.

### API REST (scripts/!adetailer.py:1195-1208)
```
GET /adetailer/v1/version   → {"version": "..."}
GET /adetailer/v1/schema    → JSON Schema do ADetailerArgs
GET /adetailer/v1/ad_model  → {"ad_model": ["face_yolov8n.pt", ...]}
```
(Não há endpoint de geração próprio — o uso é via `alwayson_scripts["ADetailer"]` no txt2img/img2img.)

### XYZ Grid (scripts/!adetailer.py:1085-1178)
Registra eixos `[ADetailer] ...` no script xyz_grid: model, prompt, negative prompt, Prompt S/R, dilate/erode, denoise, CFG, inpaint only masked, padding, sampler, scheduler, noise multiplier, ControlNet model. `set_value` escreve em `p._ad_xyz` e é mergeado no get_args (!adetailer.py:238-239). S/R de prompt funciona no main prompt e/ou no ADetailer prompt.

### Settings da extensão (on_ui_settings, !adetailer.py:942-1058)
- `ad_max_models` (4): nº de tabs (1..15, reload UI)
- `ad_extra_models_dir`: dirs extras de modelos separados por `|`
- `ad_save_previews`: salvar previews de máscara
- `ad_save_images_before`: salvar imagem antes do ADetailer
- `ad_only_selected_scripts` / `ad_script_names`: scripts que rodam dentro do inpaint
- `ad_bbox_sortby`: ordem dos bboxes (None / Position L→R / Center→Edge / Area)
- `ad_dynamic_denoise_power` e `ad_match_inpaint_bbox_size` (ver fix_p2)

## Ideias reutilizáveis
- **Multi-personagem consistente** (projeto IAS): usar tab rosto com `[SEP]` + `ad_bbox_sortby=Position (left to right)` — a ordem do inpainting fica esquerda→direita, casando com a ordem das regiões do Forge Couple.
- **Mãos**: tab com `hand_yolov8n.pt`, denoise mais alto (0.5–0.65) e prompt de "mãos femininas" — inpainting de mãos não garante perfeição, mas melhora muito. Combinar com prompt no positivo (`five fingers, spread fingers` conforme a pose).
- **Olhos**: `mediapipe_face_mesh_eyes_only` ou `full_eyes_detect_v1.pt` (detecção de pares de olhos) para refinar olhos sem tocar no resto do rosto.
- **Denoise dinâmico**: para cenas com mãos pequenas no fundo, `ad_dynamic_denoise_power` (2–4) aumenta o denoise de áreas pequenas automaticamente.
- **Consistência com ControlNet**: para inpaint com denoise alto (0.8) usar ControlNet openpose (composição) ou inpaint+harmonious (consistência de área).
- **O resultado de cada tab é entrada do próximo** — na configuração do IAS, a ordem rosto→olhos→mãos significa que o refinamento é progressivo.

## O que NÃO se aplica
- **Não é um fixer de qualidade** — só redesenha regiões detectadas. Face restoration (`ad_restore_face`, CodeFormer/GFPGAN) é opcional e pode alterar a identidade.
- **`[SEP]` + mais objetos que prompts**: o ÚLTIMO prompt é reutilizado — para 3+ personagens, garanta prompts por região ordenados.
- **Ordem de detecção é arbitrária** sem `ad_bbox_sortby` — confiar na ordem "natural" do YOLO quebra a correspondência com `[SEP]`.
- **Skip img2img** é uma hack (steps=1, sampler=Euler, 128×128) e **não é suportado em img2img inpainting** (!adetailer.py:214-218) — para img2img com máscara manual, desative.
- **NansException** (NaN durante o inpaint) é capturado e o objeto é pulado — não é um erro fatal do extension.
- **AGPL**: ADetailer é AGPL (deriva de webui + ultralytics) — relevante se for incorporar código.
