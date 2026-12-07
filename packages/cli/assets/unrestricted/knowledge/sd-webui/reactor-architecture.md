# ReActor Internals — Arquitetura Completa

## Objetivo
Documentar a arquitetura interna real do ReActor (sd-webui-reactor-sfw) baseada na leitura direta dos fontes instalados, servindo de "manual interno" para analisar, otimizar e modificar o plugin e qualquer pipeline que o use via API (`/reactor/image`). Este documento complementa `sd-webui/sd-webui-reactor.md` (visão conceitual) e `sd-webui/dupla-cfg-regional-reactor.md` (uso prático em duplas).

Fontes analisadas (v1.0.8a instalada local; repo main `sd-webui-reactor-sfw-main` v0.7.1-b3 — código essencialmente idêntico, diferenças anotadas no fim):
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_swapper.py` (845 linhas) — coração do swap
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_api.py` (204 linhas) — API externa
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_helpers.py` (261 linhas) — utils
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_entities/face.py` (147) e `rect.py` (78) — entidades
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/reactor_modules/reactor_mask.py` (176) — máscara
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_inferencers/bisenet_mask_generator.py` (86) — BiSeNet
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_inferencers/mask_generator.py` (36) — base abstrata
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_globals.py`, `reactor_xyz.py`, `reactor_faceswap.py`
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/console_log_patch.py` (125) — silenciamento do insightface (NOVO)

## Conceitos-chave
- **inswapper_128.onnx**: modelo de face-swap da InsightFace. Entrada/saída em 128x128. Carregado via `insightface.model_zoo.get_model(model_path, providers=PROVIDERS)` em `reactor_swapper.py:160`.
- **buffalo_l**: pacote de modelos InsightFace usado para análise (detecção, landmark, idade, sexo, embedding). Carregado via `insightface.app.FaceAnalysis(name="buffalo_l", ...)` em `reactor_swapper.py:149`.
- **Providers ONNX**: `CUDAExecutionProvider` ou `CPUExecutionProvider`, escolhidos pelo parâmetro `device` (`reactor_swapper.py:385`). O provider global `PROVIDERS` é definido em `reactor_swapper.py:54-58`.
- **face_index / source_faces_index**: índices de rosto NA IMAGEM ALVO e NA FONTE, respectivamente. Resolvidos SEMPRE por `sorted(face, key=lambda x: x.bbox[0])` — ordena pelo X da bounding box. **Não confie em face_index para layout vertical**.
- **EnhancementOptions**: dataclass com restorer (CodeFormer/GFPGAN) e upscaler (`reactor_swapper.py:63-72`).
- **DetectionOptions**: dataclass com `det_thresh` (0.5) e `det_maxnum` (0 = ilimitado) (`reactor_swapper.py:74-77`).
- **Hash caching**: o ReActor cacheia rostos analisados por MD5 da imagem (`get_image_md5hash` em `reactor_helpers.py:156`). Evita re-analisar mesma imagem repetida.

## Como funciona — Fluxo interno do swap

### 1. Entrada da API (`reactor_api.py`)
O endpoint `POST /reactor/image` (`reactor_api.py:105-173`):
1. Decodifica `source_image` e `target_image` via `api.decode_base64_to_image` (`reactor_api.py:133-134`).
2. Extrai o canal alpha do target, se RGBA (`reactor_api.py:136-139`).
3. Monta `EnhancementOptions` e `DetectionOptions` (`reactor_api.py:149-150`).
4. Resolve o modelo completo: `get_full_model(model)` faz glob em `models/insightface/*` e retorna o path (`reactor_api.py:82-88`).
5. Executa `swap_face` em thread pool (`ThreadPoolExecutor(max_workers=8)`, `reactor_api.py:104`) via `run_event` (asyncio) — `reactor_api.py:157`.
6. Reinsere o alpha se existia (`reactor_api.py:160-162`).
7. Retorna `{"image": api.encode_pil_to_base64(result)}` (`reactor_api.py:173`).

**Nota**: a API aceita `source_image` base64 como STRING. Internamente o `swap_face` faz `b64decode` + `Image.open(io.BytesIO(...))` (`reactor_swapper.py:392-403`).

### 2. Orquestração (`swap_face`, `reactor_swapper.py:357-639`)
Três modos de fonte (parâmetro `select_source`):
- `0` — imagem única (`source_img`).
- `1` — face model `.safetensors` carregado (`load_face_model`, `reactor_helpers.py:192`).
- `2` — pasta de imagens (`get_images_from_folder`).

Passos:
1. Converte `target_img` para BGR (`cv2.cvtColor(np.array(target_img), cv2.COLOR_RGB2BGR)`, linha 405).
2. **Análise da fonte**: `analyze_faces(source_img, det_thresh, det_maxnum)` — linha 555. Com hash-check, só re-analisa se o MD5 mudou (linhas 538-559).
3. **Análise do alvo**: idem, `analyze_faces(target_img, ...)` — linha 597.
4. `get_face_single` seleciona o rosto fonte com índice `source_faces_index[0]` (linha 609).
5. `operate` faz o swap propriamente (linha 627).

### 3. Seleção do rosto (`get_face_single`, `reactor_swapper.py:310-351`)
```python
return sorted(face, key=lambda x: x.bbox[0])[face_index], 0, face_age, face_gender
```
- Se `len(face) == 0` e `det_size > 320`, **reduz a det_size pela metade e re-analisa** (fallback recursivo, linhas 331-346).
- Extrai idade (`get_face_age`, linha 287) e sexo (`get_gender`, linha 253) — buffers invertidos (`gender.reverse()`).

### 4. Swap (`operate`, `reactor_swapper.py:738-836`)
```python
face_swapper = getFaceSwapModel(model)          # linha 761
...
swapped_image = face_swapper.get(result, target_face, source_face)  # linha 790
```
- Para cada `face_num` em `faces_index` (lista), seleciona o rosto alvo correspondente e troca.
- `mask_face=True` → `apply_face_mask` (máscara BiSeNet) antes de compor (linha 793).
- Ao final, se `swapped > 0` e há `enhancement_options`, roda `enhance_image` (restore+upscale) (linha 828-832).

## Como funciona — Fluxo da UI (script txt2img)

O `FaceSwapScript` (`reactor_faceswap.py:57`) é um `scripts.Script` com `show() → AlwaysVisible`, ou seja, aparece em toda geração.

### Tabs da UI
- **Main** (`ui_main`): imagem fonte, tab single/múltipla, `select_source`, `source_faces_index`, `faces_index`, gender, restorer, `mask_face` (`reactor_faceswap.py:80`).
- **Detection** (`ui_detection`): `det_thresh`, `det_maxnum` (linha 83).
- **Upscale** (`ui_upscale`): `restore_first`, upscaler, scale, visibility, `upscale_force` (linha 86).
- **Tools** (`ui_tools`): build/blend de face models (linha 89).
- **Settings** (`ui_settings`): `model`, `device`, `console_logging_level`, `source_hash_check`, `target_hash_check` (linha 92).

### Ordem de execução
1. **`process()`** (`reactor_faceswap.py:165`): parse dos índices a partir de strings CSV: `source_faces_index.strip().replace(" ","").strip(",").split(",")` filtrando `isnumeric()` (linhas 247-252). Defaults: `[0]` se vazio.
2. Se img2img + `swap_in_source` → faz o swap nos `p.init_images` ANTES da geração (linhas 287-323).
3. **`postprocess()`** (linha 329): se `swap_in_generated` → faz o swap nas imagens geradas. Com fonte múltipla/pasta, salva com sufixo `-swapped` (linhas 350-410).

### Parsing dos índices (importante)
```python
# reactor_faceswap.py:247-256
self.source_faces_index = [
    int(x) for x in source_faces_index.strip().replace(" ", "").strip(",").split(",")
    if x.isnumeric()
]
self.faces_index = [
    int(x) for x in faces_index.strip().replace(" ", "").strip(",").split(",")
    if x.isnumeric()
]
if len(self.source_faces_index) == 0: self.source_faces_index = [0]
if len(self.faces_index) == 0: self.faces_index = [0]
```
**Valores válidos**: `"0"`, `"0,1"`, `"0, 1,2"`, `""`. Qualquer coisa não numérica é descartada silenciosamente. A API (`reactor_api.py:109-110`) já recebe `list[int]` diretamente (Body), sem parsing.

### sobreescrever opções globais (linhas 270-275)
Em batch (`job_count > 0`), o script lê `shared.opts.data['restorer_visibility']`, `['codeformer_weight']`, `['mask_face']`, `['face_model']` se existirem — ou seja, as opções do Settings podem sobrescrever as da UI.

### postprocess e pós-processamento
- **`postprocess()`** (linha 329): itera sobre as imagens geradas (`processed.images[index_of_first_image:]`), aplica `swap_face` em cada uma e faz `append(result)` OU substitui a lista (`result_images = result` para fonte múltipla/pasta, linhas 385-391). Salva com sufixo `-swapped` e, se `return_grid`, monta grid com `make_grid` (linhas 419-425).
- **`postprocess_image()`** (linha 450): caminho alternativo por imagem (usado com fonte única ou face model). Atualiza `script_pp.image` com `PostprocessedImage(result)` (linhas 486-490).
- **`postprocess_batch()`** (linha 445): esqueleto para batch, lê `kwargs["images"]` sem aplicar swap (hook reservado).

**Dica prática**: quando `source_imgs` está presente (multi-fonte) ou `select_source == 2` (pasta), o script seta `p.do_not_save_samples = True` (linha 280-281) e o salvamento é feito manualmente com o sufixo `-swapped`.

### Extras (pós-processamento standalone)
`FaceSwapScriptExtras` (`reactor_faceswap.py:501`) expõe o ReActor como `ScriptPostprocessing` (order 20000) — disponível no tab "Extra" da WebUI para trocar rosto de imagens avulsas.

## Classes importantes

| Classe | Arquivo | Papel |
|---|---|---|
| `EnhancementOptions` | `reactor_swapper.py:63` | Restorer + upscaler + visibilidades |
| `DetectionOptions` | `reactor_swapper.py:74` | det_thresh, det_maxnum |
| `FaceArea` | `reactor_entities/face.py:12` | Recorte do rosto + margem + escala |
| `Rect` | `reactor_entities/rect.py:19` | Bounding box (com `.to_square()`) |
| `Point`/`Landmarks` | `reactor_entities/rect.py:6,11` | Landmarks de olhos/boca |
| `BiSeNetMaskGenerator` | `reactor_inferencers/bisenet_mask_generator.py:12` | Segmentação facial |
| `MaskGenerator` | `reactor_inferencers/mask_generator.py` | Base das máscaras |
| `FaceSwapScript` | `reactor_faceswap.py:57` | Script da UI (txt2img) |

## Funções importantes

| Função | Local | Descrição |
|---|---|---|
| `swap_face(...)` | `reactor_swapper.py:357` | Orquestra tudo |
| `operate(...)` | `reactor_swapper.py:738` | Loop de swap por face_index |
| `get_face_single(...)` | `reactor_swapper.py:310` | Seleciona rosto por índice (ordena por X) |
| `analyze_faces(...)` | `reactor_swapper.py:304` | Detecta rostos com buffalo_l |
| `getFaceSwapModel(path)` | `reactor_swapper.py:155` | Carrega/cacheia inswapper_128.onnx |
| `getAnalysisModel()` | `reactor_swapper.py:146` | Carrega/cacheia FaceAnalysis |
| `restore_face(...)` | `reactor_swapper.py:165` | CodeFormer (w) ou GFPGAN + blend |
| `upscale_image(...)` | `reactor_swapper.py:190` | Upscaler com visibilidade |
| `enhance_image(...)` | `reactor_swapper.py:213` | Ordem restore/upscale controlada por `do_restore_first` |
| `apply_face_mask(...)` | `reactor_modules/reactor_mask.py:53` | Máscara BiSeNet + blur + composição |
| `get_image_md5hash(...)` | `reactor_helpers.py:156` | Hash da imagem (cache) |
| `build_face_model(...)` | `reactor_swapper.py:641` | Cria .safetensors de um rosto |
| `blend_faces(...)` | `reactor_swapper.py:675` | Mean/Median/Mode de embeddings |

## Algoritmo — o que acontece exatamente com `face_index`

```
faces_index = [0, 1]   # exemplo: trocar 2 rostos do alvo

target_faces = analyze_faces(target_img)          # lista de Face detectados
for face_num in faces_index:                       # operate, linha 765
    target_face = sorted(target_faces, key=bbox[0])[face_num]   # linha 781
    swapped_image = face_swapper.get(result, target_face, source_face)
```

**Crítico**: `sorted(face, key=lambda x: x.bbox[0])` ordena pela coordenada X do canto superior-esquerdo da bbox. Para uma imagem com 2 personagens lado a lado (horizontal), `[0]` = o da ESQUERDA, `[1]` = o da DIREITA. Para layout vertical (cima/baixo), os X podem ser iguais/aleatórios → índice instável. **Solução usada na dupla**: recortar a metade e aplicar o swap no recorte (ver `dupla-cfg-regional-reactor.md`).
## Multiplicidade de índices (fonte ≠ alvo)

O `operate` aceita `source_faces_index` e `faces_index` como listas. Regras validadas em `reactor_swapper.py:513,622`:
- **1 fonte → N alvos**: `source_faces_index=[0]`, `faces_index=[0,1]` → o MESMO rosto fonte é aplicado nos 2 rostos do alvo.
- **N fontes → N alvos**: `source_faces_index=[0,1]`, `faces_index=[0,1]` → para cada alvo, o `operate` detecta o rosto fonte correspondente por posição (`source_face_idx`, linhas 768-777).
- **Combinações inválidas**: se `len(source_faces_index)` não for 0, 1 ou igual a `len(faces_index)` → log de erro e não swap.

**Comportamento do `source_face_idx`** (`operate`, linhas 763-777): para o primeiro alvo (`face_num`), usa o `source_face` já resolvido fora do loop; para os demais, chama `get_face_single` com `source_faces_index[source_face_idx]`.

### Sequência exata do `operate` com mask

```
for face_num in faces_index:                         # :765
    target_face = get_face_single(target, face_num)  # :781
    swapped_image = face_swapper.get(result, target_face, source_face)  # :790
    if mask_face:
        result = apply_face_mask(swapped_image, result, target_face, entire_mask_image)  # :793
    else:
        result = swapped_image
    swapped += 1
# fim do loop
result_image = RGB(result)                          # :826
if enhancement and (swapped > 0 or upscale_force):
    if mask_face: enhance_image_and_mask(...)       # :830 (composite + restore + upscale)
    else: enhance_image(...)                        # :832
```

**Atenção**: `apply_face_mask` acumula a máscara em `entire_mask_image` (variável global compartilhada entre iterações) — para múltiplos rostos, cada um contribui sua região. No fim, `enhance_image_and_mask` faz `Image.composite(result, original, mask)` para que o restorer só atue dentro das máscaras (`reactor_swapper.py:240,247`).

## Swap com fonte múltipla ou pasta (select_source == 2)

Em `swap_face` (`reactor_swapper.py:417-524`), quando `select_source == 2` (pasta) ou `source_imgs` fornecido:

1. `get_images_from_folder(source_folder)` ou `get_images_from_list(source_imgs)` — linha 425. Se `random_image`, sorteia uma (`get_random_image_from_folder`, linha 422).
2. Para cada imagem fonte `i`:
   - Converte para BGR (linha 432).
   - Hash-check por item: mantém `SOURCE_IMAGE_LIST_HASH[i]`; só re-analisa se mudou (`analyze_faces`), senão reutiliza `SOURCE_FACES_LIST[i]` (linhas 435-471).
3. Analisa o alvo (hash-check em `TARGET_IMAGE_HASH`) — linhas 478-503.
4. Para cada fonte, resolve `source_face = get_face_single(source_faces_index[0])` e chama `operate` — linhas 505-518.
5. Retorna `result` como LISTA (uma imagem por fonte) — linha 524.

**Diferença de retorno**: com fonte única o retorno é `(PIL.Image, output, swapped)`; com múltipla/pasta o retorno é `(list[Image], output, swapped)`. O código cliente deve tratar os dois formatos — a UI faz isso em `postprocess` (`len(result) > 0` vs `result is not None`, linhas 386-409).

**Uso prático**: útil para testar N imagens de referência do personagem de uma vez e escolher o melhor resultado — o ReActor retorna um swap por fonte.

## Estruturas de dados
- **`Face`** (insightface.app.common.Face): dict-like com `bbox` (4 floats), `kps` (5x2), `det_score`, `landmark_3d_68`, `pose`, `landmark_2d_106`, `embedding` (512 floats), `gender`, `age`.
- **Face model `.safetensors`**: salvo com as chaves bbox/kps/det_score/landmark_3d_68/pose/landmark_2d_106/embedding/gender/age via `save_face_model` (`reactor_helpers.py:160`), usando `torch.tensor` + `safetensors.torch.save_file`.
- **Entrada base64**: string com ou sem prefixo `data:image/...;base64,` — o ReActor só aceita o formato puro `data:...;base64,<dados>` na UI do script `FaceSwapScript`; a API usa `api.decode_base64_to_image` do WebUI (mais permissivo).

## Paths e configuração (reactor_globals.py)

| Constante | Path | Uso |
|---|---|---|
| `MODELS_PATH` | `models/` do WebUI | raiz |
| `SWAPPER_MODELS_PATH` | `models/insightface/` | inswapper_128.onnx + buffalo_l |
| `REACTOR_MODELS_PATH` | `models/reactor/` | criado no boot (linha 23) |
| `FACE_MODELS_PATH` | `models/reactor/faces/` | face models `.safetensors` |
| `DEVICE` | lido de `last_device.txt` | persistido via `set_Device()` (`reactor_helpers.py:28-32`) |
| `DEVICE_LIST` | `["CPU", "CUDA"]` | validação do device |

**Observações**:
- `last_device.txt` fica na raiz da extensão e persiste o último device escolhido (global, não por sessão).
- `models_path` é resolvido com fallback `modules.paths_internal` → `modules.paths` → `os.path.abspath("models")`.

## Grid search via XYZ (reactor_xyz.py)

O ReActor registra eixos extras no script xyz_grid (`reactor_xyz.py:70-82`):
- `[ReActor] CodeFormer Weight` (float 0-1)
- `[ReActor] Restorer Visibility` (float 0-1)
- `[ReActor] Face Mask Correction` (bool)
- `[ReActor] Face Models` (lista de face models)

Aplicadores escrevem em `opts.data` (`float_applier`/`bool_applier`/`str_applier`, linhas 41-67). Como `process()` lê essas chaves de `shared.opts.data` quando `job_count > 0` (linhas 270-275 do faceswap), o grid search funciona em batch.

## Exemplos reais de código (dos fontes)

### Cache de modelos (já existe no ReActor)
```python
# reactor_swapper.py:104-108
FS_MODEL = None
ANALYSIS_MODEL = None
MASK_MODEL = None

def getAnalysisModel():                       # :146
    global ANALYSIS_MODEL
    if ANALYSIS_MODEL is None:
        ANALYSIS_MODEL = insightface.app.FaceAnalysis(
            name="buffalo_l", providers=PROVIDERS,
            root=os.path.join(models_path, "insightface")
        )
    return ANALYSIS_MODEL

def getFaceSwapModel(model_path: str):        # :155
    global FS_MODEL
    global CURRENT_FS_MODEL_PATH
    if CURRENT_FS_MODEL_PATH is None or CURRENT_FS_MODEL_PATH != model_path:
        CURRENT_FS_MODEL_PATH = model_path
        FS_MODEL = insightface.model_zoo.get_model(model_path, providers=PROVIDERS)
    return FS_MODEL
```
**Lição**: modelos são singletons globais. O mesmo padrão foi aplicado no `gerar-dupla-v2.py` (`get_yolo()`).

### Hash-cache de rostos analisados
```python
# reactor_swapper.py:538-559 (fonte); :580-601 (alvo)
source_image_md5hash = get_image_md5hash(source_img)
if SOURCE_IMAGE_HASH is None:
    SOURCE_IMAGE_HASH = source_image_md5hash
    source_image_same = False
else:
    source_image_same = True if SOURCE_IMAGE_HASH == source_image_md5hash else False
    if not source_image_same:
        SOURCE_IMAGE_HASH = source_image_md5hash
if SOURCE_FACES is None or not source_image_same:
    source_faces = analyze_faces(source_img, ...)   # só analisa se hash mudou
    SOURCE_FACES = source_faces
elif source_image_same:
    source_faces = SOURCE_FACES                      # reutiliza rostos cacheados
```

### Máscara BiSeNet com blur
```python
# reactor_modules/reactor_mask.py:53-76
def apply_face_mask(swapped_image, target_image, target_face, entire_mask_image):
    mask_generator = BiSeNetMaskGenerator()
    face = FaceArea(target_image, Rect.from_ndarray(np.array(target_face.bbox)), 1.6, 512, "")
    face_image = np.array(face.image)
    mask = mask_generator.generate_mask(
        face_image,
        face_area_on_image=face.face_area_on_image,
        affected_areas=["Face"], mask_size=0, use_minimal_area=True
    )
    mask = cv2.blur(mask, (12, 12))                     # suaviza bordas
    larger_mask = cv2.resize(mask, dsize=(face.width, face.height))
    entire_mask_image[face.top:face.bottom, face.left:face.right] = larger_mask
    result = Image.composite(Image.fromarray(swapped_image),
                             Image.fromarray(target_image),
                             Image.fromarray(entire_mask_image).convert("L"))
    return np.array(result)
```
**Observação**: o `BiSeNetMaskGenerator` é instanciado DENTRO de `apply_face_mask` (linha 55) — ou seja, recarrega o modelo de parsing a cada swap com mask. Ponto de otimização (cache em singleton).

### Fallback de detecção (reduzir det_size)
```python
# reactor_swapper.py:344-346
if len(face) == 0 and det_size[0] > 320 and det_size[1] > 320:
    det_size_half = half_det_size(det_size)          # (640,640) -> (320,320)
    return get_face_single(img_data, analyze_faces(img_data, det_size_half, ...),
                           face_index, det_size_half, ...)
```
Tenta detectar com resolução menor se a padrão falhou.

## Problemas conhecidos
- **face_index vertical instável** — ver seção "Algoritmo". O `bbox[0]` (X) não distingue cima/baixo.
- **BiSeNetMaskGenerator recarregado a cada chamada** (`reactor_mask.py:55`) — lento se `mask_face=True`.
- **Análise serial**: `analyze_faces` faz `copy.deepcopy(getAnalysisModel())` (linha 306) + `prepare` + `get` — copiar o modelo é caro; feito a cada imagem.
- **`gender.reverse()`** (linha 258) inverte a lista de sexos antes de indexar — é um hack; se `face_index` vier ordenado por X, a correspondência de idade/sexo pode apontar para o rosto errado quando há 2+ rostos. (Na prática o swap usa a bbox, só o log de idade/sexo pode divergir.)
- **Alpha da API**: só é preservado se o target original era RGBA; o resultado convertido para RGB perde alpha do PNG.
- **NSFW detector** (`vit-base-nsfw-detector`) é baixado automaticamente se ausente (`reactor_helpers.py:248`), mas na prática `check_sfw_image` é um no-op que só retorna a imagem (`reactor_swapper.py:354`).

## Análise de performance por cenário (RTX 3060 12GB, estimativa)

| Operação | Custo relativo | Observação |
|---|---|---|
| `getAnalysisModel()` primeiro uso | Alto | Carrega buffalo_l completo no 1º swap |
| `analyze_faces` (detecção 640x640) | Médio | deepcopy + prepare + get por imagem |
| `inswapper_128.get(...)` (1 swap) | Baixo | Inferência ONNX 128x128 rápida |
| `restore_face` CodeFormer | Alto | Modelo de restauração completo |
| `upscale_image` ESRGAN | Alto | Upscaler neural |
| `apply_face_mask` (BiSeNet) | Médio-Alto | Carrega modelo de parsing + segmentação |
| Converte PIL↔numpy↔BGR por etapa | Baixo | Cada conversão custa uma cópia de array |

**Gargalos práticos**: (1) análise facial (buffalo_l) domina se a imagem tem muitos rostos; (2) BiSeNet se `mask_face=True`; (3) restorer/upscaler são opcionais mas caros.

**Recomendações de uso via API**:
- Reutilize a MESMA imagem fonte (hash-cache do ReActor evita re-analisar).
- Prefira `face_restorer="None"` e `upscaler="None"` quando o pipeline já faz refine depois (caso do `gerar-dupla-v2.py`).
- Para dupla horizontal, passe `face_index=[0,1]` ou chame 2x com `[0]` e `[1]`.

## Fluxo completo (diagrama de sequência)

```
Cliente (gerar-dupla-v2.py)
  │  POST /reactor/image (JSON body)
  ▼
reactor_api.py:133-134  decode_base64_to_image(source, target)
reactor_api.py:149-150  EnhancementOptions + DetectionOptions
reactor_api.py:151      get_full_model("inswapper_128.onnx")
reactor_api.py:157      await run_event(swap_face, ...)  [ThreadPool 8]
  │
  ▼
reactor_swapper.py:357  swap_face()
  │  ├─ :385  PROVIDERS = CUDA/CPU
  │  ├─ :405  target_img → BGR numpy
  │  ├─ :555  analyze_faces(source_img)          [buffalo_l]
  │  ├─ :597  analyze_faces(target_img)
  │  ├─ :609  get_face_single(source, idx=[0])   [sorted bbox[0]]
  │  └─ :627  operate(...)
  │         ├─ :761  getFaceSwapModel(inswapper)
  │         ├─ :781  get_face_single(target, face_num)
  │         ├─ :790  swapped_image = swapper.get(result, target_face, source_face)
  │         ├─ :793  [mask_face] apply_face_mask(BiSeNet)
  │         └─ :826-832  [enhancement] enhance_image (restore+upscale)
  ▼
reactor_api.py:173      return {"image": base64(result)}
```

## Possíveis otimizações
- **Cache do BiSeNet** em módulo global (como `FS_MODEL`) em vez de instanciar por chamada.
- **ProcessPool vs ThreadPool**: o `reactor_api.py` usa `ThreadPoolExecutor(8)` — GPUs CUDA têm GIL liberado em inferência ONNX, então threads OK; para CPU puro, ProcessPool poderia ajudar.
- **Reutilizar `analyze_faces`**: evitar o `deepcopy` do FaceAnalysis; usar instância compartilhada com `prepare` uma vez (buffer_l é thread-safe para `get` na maioria dos builds).
- **Pré-alinhar imagens fonte**: se a fonte é sempre a mesma (ex.: foto do personagem), extrair o embedding UMA vez e reutilizar via face model `.safetensors` (o ReActor já suporta `select_source=1`).

## Ideias reutilizáveis para MakaiCode / projetos externos
- **Singleton de modelos pesados** com cache por path — padrão aplicável a qualquer pipeline.
- **Hash-based cache de análises caras** (MD5 da imagem → resultado) — evita recomputar detecções repetidas.
- **Fallback de resolução de detecção** (tentar menor resolução antes de falhar).
- **Máscara de blending com blur** para suavizar composição — padrão de qualidade de imagem.
- **Endpoint async com ThreadPoolExecutor** para não bloquear o servidor (padrão do reactor_api).

## Face Models (build e blend)

### `build_face_model` (`reactor_swapper.py:641-673`)
1. Converte para BGR, `analyze_faces(image, det_size)` (linha 654).
2. Se nenhum rosto encontrado com det_size padrão, tenta metade da resolução (linhas 656-658).
3. Salva `face_model[0]` (o PRIMEIRO rosto) em `FACE_MODELS_PATH/<name>.safetensors` via `save_face_model` (linhas 662-663).
4. Retorna `face_model[0]` se `save_model=False` (usado pelo blend).

**Importante**: salva só o rosto de índice 0 (o primeiro por X). Para extrair um rosto específico, o cliente deve recortar a imagem antes.

### `blend_faces` (`reactor_swapper.py:675-735`)
- Calcula o embedding combinado de N imagens com `compute_method`: 0=Mean, 1=Median, 2=Mode (`scipy.stats.mode`).
- `shape_check=True` valida que todos os embeddings têm a mesma forma (senão descarta a imagem, linhas 692-700).
- Constrói um `Face` novo com bbox/kps/landmarks do primeiro rosto e embedding combinado (linhas 713-723).
- Salva em `FACE_MODELS_PATH/<name>.safetensors`.

**Dica**: combinar 3-5 fotos do personagem com Mean produz um rosto mais estável que uma única foto — boa prática para consistência da Lila/Betty em múltiplas cenas.

### Uso via API
- `GET /reactor/facemodels` → lista face models existentes.
- `POST /reactor/facemodels` com `source_images` (base64 list) + `name` + `compute_method` → build/blend e retorna a lista atualizada (`reactor_api.py:190-198`).
- Para USAR um face model no swap: `select_source=1` + `face_model="<nome>.safetensors"` (`reactor_api.py:126`).

## Novidades do repo main (v0.7.1-b3) vs manual (v1.0.8a)
O código baixado de `github.com/Gourieff/sd-webui-reactor` (branch main, `scripts/reactor_version.py:2` → `v0.7.1-b3`) é essencialmente o mesmo analisado aqui; a API segue marcada "v1.0.8a" na docstring. Diferenças reais:

- **`console_log_patch.py` (NOVO, 125 linhas)** — silencia o ruído do `insightface` no console. Faz monkey-patch de 5 pontos do insightface: `model_zoo.get_default_providers` (passa a retornar `['TensorrtExecutionProvider', 'CUDAExecutionProvider', 'CPUExecutionProvider']`), `ModelRouter.get_model` (mesma lógica de classificação RetinaFace/Landmark/Attribute/INSwapper/ArcFaceONNX), `FaceAnalysis.__init__`/`prepare` (com `onnxruntime.set_default_logger_severity(3)`), `INSwapper.__init__`. `apply_logging_patch(level)` com 3 níveis: `0`=patched+WARNING, `1`=patched+STATUS, `2`=original+INFO. Chamado em `reactor_swapper.py:659` com `apply_logging_patch(1)`.
- **`check_process_halt` / `reset_messaged` (`reactor_swapper.py:79-101`)** — cooperam com o estado do WebUI: se `shared.state.interrupted` ou `.skipped`, loga "Stopped by User"/"Skipped by User" uma única vez (flags `MESSAGED_STOPPED`/`MESSAGED_SKIPPED` resetadas em `reset_messaged` quando o state volta ao normal). Checado nos pontos de corte: linhas 168/193/216/234 (com `msgforced=True`) e 356/396/775 (troca, enhance, operações de loop).
- **`import scripts.reactor_sfw as sfw` (`reactor_swapper.py:38`)** — hook de conteúdo NSFW (o arquivo `reactor_sfw.py` de 18 linhas usa `NSFWDET_MODEL_PATH=models/nsfw_detector/vit-base-nsfw-detector` + `check_nsfwdet_model`; modelos de detecção NSFW são baixados automaticamente).
- **`process_face_image` (`reactor_modules/reactor_mask.py:34-50`)** — gera um overlay de debug colorido do rosto detectado (máscara + bbox + landmarks, alpha 0.3) usado no modo visual da UI; não altera o resultado final.
- **PROVIDERS por DEVICE**: `PROVIDERS` = `['CUDAExecutionProvider']` se CUDA, senão CPU (vs lista fixa na versão antiga).
- **install.py**: baixa `inswapper_128.onnx` de `huggingface.co/datasets/Gourieff/ReActor/resolve/main/models/inswapper_128.onnx` para `models/insightface/`.

## O que NÃO se aplica
- **face_index como coordenada espacial confiável**: aplica-se apenas a layout horizontal; para vertical/casos complexos, use recorte-região (ver `dupla-cfg-regional-reactor.md`).
- **inswapper_128.onnx como "troca facial perfeita"**: o modelo tem 128x128 de resolução interna; rostos muito pequenos na imagem produzem resultados fracos. Não confiar para faces minúsculas.
- **`mask_face=True` em pipeline de alta performance**: BiSeNet em Python por chamada é lento; em produção, considere pré-processar máscaras ou usar ferramentas de menor custo.
- **O provider CPU**: funcionará, mas com forte queda de qualidade/perf; nunca usar para batch em CPU.

## Referências (código real lido)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_swapper.py` — swap_face (357), operate (738), get_face_single (310), analyze_faces (304), getAnalysisModel (146), getFaceSwapModel (155), enhance_image (213), check_process_halt (89), apply_logging_patch (659)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_api.py` — /reactor/image (105), /reactor/models (175), /reactor/upscalers (180), /reactor/facemodels GET (185) e POST (190)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_helpers.py` — get_image_md5hash (156), save/load_face_model (160/192), get_models (178), get_facemodels (200)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_faceswap.py` — FaceSwapScript.process (165), postprocess (329)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_entities/face.py` — FaceArea (12), recorte com margem e escala
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/reactor_modules/reactor_mask.py` — apply_face_mask (53), process_face_image (34)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_inferencers/bisenet_mask_generator.py` — BiSeNetMaskGenerator (12)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_globals.py` — paths/constantes
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_xyz.py` — grid search (X/Y/Z)
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/console_log_patch.py` — apply_logging_patch (116), monkey-patch do insightface

Projeto upstream: github.com/Gourieff/sd-webui-reactor
