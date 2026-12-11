# ONNX Runtime — Model Serving, Providers e Cache (Dos Fontes Reais)

## Objetivo
Documentar como modelos ONNX (insightface/ReActor, wd14-tagger) são carregados e servidos na WebUI/Forge com onnxruntime, baseado na leitura direta dos fontes instalados no ambiente (`insightface 0.7.3`, `onnxruntime 1.23.2`/GPU 1.19.2, `opencv_contrib_python 4.8.1.78`). Cobre: providers (CUDA/TensorRT/CPU), sessão única vs múltipla, monkey-patch de inicialização, cache de anchors, batched inference, threading, e o padrão singleton de modelo usado pelo ReActor. Complementa `sd-webui/reactor-architecture.md` (que foca no fluxo da extensão) — aqui o foco é a CAMADA de serving ONNX em si.

Fontes analisadas:
- `venv/lib/python3.10/site-packages/insightface/model_zoo/model_zoo.py` (98) — ModelRouter, PickableInferenceSession, providers default
- `venv/lib/python3.10/site-packages/insightface/model_zoo/scrfd.py` (348) — detector YOLO SCRFD + center_cache + NMS
- `venv/lib/python3.10/site-packages/insightface/model_zoo/inswapper.py` (105) — swapper ONNX
- `venv/lib/python3.10/site-packages/insightface/model_zoo/arcface_onnx.py` (92) — embedding ONNX
- `venv/lib/python3.10/site-packages/insightface/app/face_analysis.py` (109) — FaceAnalysis
- `venv/lib/python3.10/site-packages/insightface/utils/storage.py` — download/ensure_available
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/console_log_patch.py` (125) — monkey-patch dos providers (TensorRT)
- `webui/extensions/sd-webui-wd14-tagger/tagger/interrogator.py` (202) — serving via HF hub + providers
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_swapper.py` (836) — uso no ReActor

## Conceitos-chave
- **Provider = execução**: `CUDAExecutionProvider`, `TensorrtExecutionProvider`, `CPUExecutionProvider`. O runtime escolhe o primeiro disponível da lista (ordem importa).
- **Sessão única por modelo**: cada `InferenceSession` compila o grafo ao ser criado. Criar uma vez e reutilizar é a regra de ouro (o ReActor usa singletons globais `FS_MODEL`/`ANALYSIS_MODEL`).
- **`PickableInferenceSession`**: wrapper que torna a sessão serializável guardando só o `model_path` (para multiprocessing — `model_zoo.py:22-33`).
- **`center_cache`**: cache dos anchor centers do detector por resolução de feature map (`scrfd.py:83,180-204`) — evita recomputar grid numpy a cada frame.
- **Batched ONNX**: `cv2.dnn.blobFromImages` empacota N imagens num blob (batch) — `arcface_onnx.get_feat` aceita lista e roda batch de uma vez.
- **Monkey-patch**: o ReActor reescreve `get_default_providers` e o `__init__` de classes do insightface em runtime (`console_log_patch.py:104-113`) para forçar TensorRT + silenciar logs.
- **Hash-check de cache**: o ReActor não re-analisa a imagem se o hash não mudou (`SOURCE_IMAGE_HASH`/`TARGET_IMAGE_HASH` em reactor_swapper.py) — evita recomputar embeddings entre samplings.

## Como funciona

### 1. Providers — como o ONNX Runtime decide onde rodar
Em `model_zoo.py:70-74`:
```python
def get_default_providers():
    return ['CUDAExecutionProvider', 'CPUExecutionProvider']

def get_default_provider_options():
    return None
```
O runtime tenta os providers NA ORDEM da lista. Se CUDA não estiver disponível no device, cai para CPU. Por isso TensorRT vem ANTES do CUDA no patch do ReActor (`console_log_patch.py:100-101`):
```python
def patched_get_default_providers():
    return ['TensorrtExecutionProvider', 'CUDAExecutionProvider', 'CPUExecutionProvider']
```
**Impacto**: com um engine TensorRT já compilado (cache `.engine`/TRT), a inferência fica bem mais rápida; mas a primeira execução paga compilação. Em máquinas sem TensorRT instalado o CUDA é o fallback.

**Forçar CPU** (sem instalar CUDA): `session.set_providers(['CPUExecutionProvider'])` — é o que o ReActor faz quando `device == "CPU"` (`reactor_swapper.py:56-58,385`):
```python
PROVIDERS = ["CUDAExecutionProvider"]   # se CUDA disponível
PROVIDERS = ["CPUExecutionProvider"]    # senão
```

### 2. Criação de sessão e roteamento por shape (`model_zoo.py:35-97`)
`ModelRouter.get_model` carrega a sessão e decide a CLASSE do modelo pelo shape de entrada/saída:
```python
session = PickableInferenceSession(self.onnx_file, **kwargs)
inputs = session.get_inputs(); input_shape = inputs[0].shape
outputs = session.get_outputs()
if len(outputs) >= 5:                       return RetinaFace(...)
elif input_shape[2] == 192:                 return Landmark(...)
elif input_shape[2] == 96:                  return Attribute(...)
elif len(inputs) == 2 and input_shape[2] == 128:  return INSwapper(...)   # 128x128
elif input_shape[2] == input_shape[3] >= 112 and input_shape[2] % 16 == 0:  return ArcFaceONNX(...)
```
**Regra prática**: o roteamento é por heurística de shape — modelos mal nomeados ainda funcionam se o shape bater. Um swapper 128×128 com 2 inputs (imagem + latent) vira `INSwapper`; um recognition 112×112 vira `ArcFaceONNX`.

### 3. FaceAnalysis — carregando o pacote buffalo_l (`face_analysis.py:23-56`)
```python
self.model_dir = ensure_available('models', name, root=root)   # baixa se não existe
onnx_files = sorted(glob.glob(osp.join(self.model_dir, '*.onnx')))
for onnx_file in onnx_files:
    model = model_zoo.get_model(onnx_file, **kwargs)
    if allowed_modules is not None and model.taskname not in allowed_modules:
        del model            # descarta (ex.: só 'detection' e 'genderage')
    elif model.taskname not in self.models:
        self.models[model.taskname] = model
assert 'detection' in self.models
```
- `prepare(ctx_id, det_thresh=0.5, det_size=(640,640))` seta o input size do detector (linha 47-56). **det_size menor = mais rápido, menos rosto pequeno detectado**.
- `get(img, max_num=0)` (linha 58-77): detecta bboxes+kpss, e para cada rosto roda TODOS os outros modelos (`model.get(img, face)`), preenchendo o objeto `Face` com embedding, gender, age.
- `ensure_available` baixa via zip do GitHub releases (`storage.py:20-50`): se a pasta existir e `force=False`, NÃO rebaixa.

### 4. SCRFD — detecção de rosto (o "YOLO" do insightface)
`scrfd.py:72-273`. Pontos de performance:
- **`_init_vars`** (88-131): infere `fmc` (3/5), strides FPN `[8,16,32]` ou `[8,16,32,64,128]`, `use_kps`, pelo número de outputs do grafo (6/9/10/15). Modelos pequenos (buffalo_l `det_10g.onnx`) usam fmc=5.
- **`forward`** (149-218): `cv2.dnn.blobFromImage` com mean 127.5/std 128.0, roda sessão, e para cada stride decodifica bboxes/kpss com `distance2bbox`/`distance2kps` (vectorized numpy — sem loops Python).
- **`center_cache`** (180-204): grid de anchors por `(height, width, stride)` cacheado (máx. 100 entradas). Num meshgrid de feature map 80×80 são 6.400 pontos × N strides — recomputar a cada frame é caro; o cache corta isso.
- **`detect`** (220-273): preserva aspect ratio — resize com scale preservado e pad com zeros (`det_img`), NMS greedy (loop while, 275-303), e se `max_num > 0` seleciona por `area - offset_dist_squared * 2.0` (prefere rostos grandes e centrados, 254-272).

**Otimização-chave para pipeline**: reduzir `det_size` para 320×320 quando a imagem é pequena (o ReActor faz `get_face_single` cair para metade do det_size quando não acha rosto — reactor_swapper.py:344-346).

### 5. ArcFace — embedding (recognition)
`arcface_onnx.py:19-92`:
- Detecta o tipo de modelo inspecionando os primeiros nós do grafo ONNX (`find_sub`/`find_mul`, linhas 25-44): modelos mxnet têm Sub+Mul → `input_mean=0, input_std=1`; os demais → `127.5`.
- `get_feat(imgs)` aceita LISTA → `cv2.dnn.blobFromImages` → batch (linhas 77-85).
- `compute_sim(feat1, feat2)` = cosseno (dot / norms).

### 6. INSwapper — o "swap" (`inswapper.py:12-105`)
- **`emap`** (linha 18): `numpy_helper.to_array(graph.initializer[-1])` — a matriz de estilo vem DENTRO do arquivo .onnx (não é parâmetro separado).
- **forward** (41-44): `(img - mean)/std` e roda sessão com 2 inputs (imagem 128×128 + latent).
- **`get`** (46-104): `face_align.norm_crop2` → `cv2.dnn.blobFromImage` → dot do latent com `emap` + L2 normalize → `session.run` → transposes para HWC → `clip(255*pred)` → `paste_back` opcional.
- **paste_back** (57-104): calcula `fake_diff` (diferença média entre fake e original), zero nas bordas de 2px, warpAffine de volta com `invertAffineTransform(M)`, erode/dilate + GaussianBlur para a máscara de fusão, e `fake_merged = img_mask * bgr_fake + (1-img_mask) * target_img`.
- **Custo estimado**: 128×128 conv net ~2-4 ms em CUDA (RTX 3060), dominado pelo warpAffine de ida e volta + blurs na resolução original.

### 7. wd14-tagger — serving via HF hub (`interrogator.py:104-201`)
- `download()` usa `hf_hub_download` (linhas 117-124) — baixa `model.onnx` + `selected_tags.csv`.
- `load()` (126-153): cria sessão com `providers = ['CUDAExecutionProvider', 'CPUExecutionProvider']` (removendo CUDA se `--use-cpu all`/`interrogate`, linhas 145-147).
- `interrogate()` (155-201): lê o shape de input da sessão, converte RGBA→white bg→RGB, `img[:, :, ::-1]` (RGB→BGR), `make_square` + `smart_resize`, expand dims, `session.run`, e mapeia os confidences contra o CSV (primeiros 4 = ratings, resto = tags).
- **Lazy load**: o modelo só carrega na PRIMEIRA `interrogate` (`if not hasattr(self, 'model') or self.model is None: self.load()`, linha 163-164).

### 8. O singleton do ReActor (`reactor_swapper.py:149-160`)
```python
ANALYSIS_MODEL = insightface.app.FaceAnalysis(
    name="buffalo_l", providers=PROVIDERS,
    root=os.path.join(models_path, "insightface"),
    allowed_modules=['detection', 'genderage'],
)
ANALYSIS_MODEL.prepare(ctx_id=ctx_id, det_size=(640, 640))
FS_MODEL = insightface.model_zoo.get_model(model_path, providers=PROVIDERS)  # inswapper
```
- `allowed_modules=['detection', 'genderage']` descarta recognition/landmark — menor uso de VRAM e inicialização mais rápida.
- Criação no import do módulo (módulo carregado uma vez) — global efetivamente singleton.

### 9. NMS e decodificação (sem loops Python)
`scrfd.py:17-70` decodifica predições brutas para bboxes/kpss de forma 100% vetorizada:
```python
def distance2bbox(points, distance, max_shape=None):
    x1 = points[:, 0] - distance[:, 0]
    y1 = points[:, 1] - distance[:, 1]
    x2 = points[:, 0] + distance[:, 2]
    y2 = points[:, 1] + distance[:, 3]
    if max_shape is not None:
        x1 = x1.clamp(min=0, max=max_shape[1])   # recorta nos limites da imagem
        ...
    return np.stack([x1, y1, x2, y2], axis=-1)
```
O NMS (linhas 275-303) é greedy com iteração de índices (loop `while order.size > 0`), mas cada iteração usa operações vetorizadas (broadcast de IoU em `order[1:]`). Para imagens com poucos rostos o loop é curto.

**`softmax` estável** (linhas 17-24): subtrai o max antes do exp para evitar overflow numérico — padrão a replicar.

### 10. Threading — pool da API e decodificação concorrente
O ReActor expõe `/reactor/image` com `ThreadPoolExecutor(max_workers=8)` (`reactor_api.py:104`) e um wrapper `run_event` via asyncio (linha 157). O `session.run` do ONNX em si NÃO é paralelizado — o pool serve para:
- decodificar múltiplas imagens base64 em paralelo (I/O-bound),
- enfileirar swaps independentes.

**Regra**: `InferenceSession.run` de um mesmo objeto não é thread-safe para execução simultânea; para paralelizar de verdade, criar N sessões (uma por worker) ou usar o `intra_op_num_threads` do runtime para parallelism dentro do modelo.

### 11. Download e cache de modelos (`storage.py`)
- `download(sub_dir, name, force=False, root)`: se `dir_path` existe e `force=False` → retorna sem baixar (linhas 12-18). Baixa `.zip` de `https://github.com/deepinsight/insightface/releases/download/v0.7`, extrai e NÃO remove o zip (linha 27 comentada).
- `ensure_available(sub_dir, name, root)`: wrapper de `download` com `force=False`.
- `download_onnx(sub_dir, model_file, ...)`: baixa arquivo `.onnx` direto (sem zip) se `download_zip=False` (linhas 33-48).

**Implicação prática**: os modelos do ReActor ficam em `webui/models/insightface/buffalo_l/` (5 arquivos .onnx). Se a pasta existir, nunca rebaixa. Para "limpar" um modelo corrompido, apagar a pasta (ou `force=True`).

## Estruturas de dados
- **`Face`** (`app/common.py`): bbox (4), kps (5×2), det_score, embedding (512), normed_embedding, gender, age, landmark_2d_106, landmark_3d_68, pose.
- **`center_cache`**: dict `{(height, width, stride): np.ndarray[(K,2)]}` de anchor centers.
- **`models` (dict do FaceAnalysis)**: `{taskname: model}` — chaves `detection`, `recognition`, `genderage`, etc.
- **emap**: `np.ndarray[512,512]` (do initializer do grafo) — projeção latent→latent.

## O fluxo de um swap completo (ReActor + ONNX) passo a passo

```
1. swap_face(source_img, target_img, ...)
   ├─ analyze source: ANALYSIS_MODEL.get(source_bgr)          # SCRFD 640 + ArcFace embed + gender/age
   ├─ analyze target: ANALYSIS_MODEL.get(target_bgr)
   ├─ get_face_single(faces, index)  → sorted por bbox[0] (X)  # face_index
   ├─ operate(): para cada alvo:
   │     source_face = get_face_single(fontes, source_idx)
   │     swapped = FS_MODEL.get(target_img, target_face, source_face)   # INSwapper (128×128)
   │     if mask_face: result = apply_face_mask(swapped, result, target_face, ...)  # BiSeNet
   └─ enhance: CodeFormer/GFPGAN + upscale (se enhancement_options)
```
**Onde o ONNX trava**: as 3 etapas de modelo (SCRFD, ArcFace, INSwapper) são sessões ONNX únicas mantidas como singletons. O BiSeNet (máscara) e os restorers (CodeFormer/GFPGAN) são PyTorch.

**Resolução dos modelos envolvidos**:
- SCRFD `det_10g.onnx`: input dinâmico, chamado com 640×640 (ou 320×320 no fallback).
- ArcFace `w600k_r50.onnx`: input fixo 112×112.
- INSwapper `inswapper_128.onnx`: input fixo 128×128, 2 entradas (img, latent).
- genderage `genderage.onnx`: input fixo 96×96.
- landmark `2d106det.onnx`: input 192×192 (não usado pelo ReActor — `allowed_modules` o exclui).

### Por que `allowed_modules` importa para VRAM/perf
O ReActor carrega buffalo_l com `allowed_modules=['detection', 'genderage']`. Comparado ao default (todos os módulos), isso:
- evita carregar `recognition` + `landmark` (menos VRAM na inicialização),
- evita rodar 2 modelos extras por rosto detectado em `FaceAnalysis.get` (linhas 72-76 de face_analysis.py).

## Exemplos reais de código (dos fontes)

### Cache de sessão pickable (para multiprocessing)
```python
# model_zoo.py:22-33
class PickableInferenceSession(onnxruntime.InferenceSession):
    def __getstate__(self):
        return {'model_path': self.model_path}
    def __setstate__(self, values):
        self.__init__(values['model_path'])
```
**Uso**: o ReActor patcha o `ModelRouter.get_model` com uma versão que reusa `PickableInferenceSession` — se o processo for forkado (multiprocess), a sessão é recriada a partir do path.

### Batched inference com blobFromImages
```python
# arcface_onnx.py:77-85
def get_feat(self, imgs):
    if not isinstance(imgs, list):
        imgs = [imgs]
    blob = cv2.dnn.blobFromImages(imgs, 1.0 / self.input_std, self.input_size,
                                  (self.input_mean, self.input_mean, self.input_mean), swapRB=True)
    net_out = self.session.run(self.output_names, {self.input_name: blob})[0]
    return net_out
```

### Detecção com det_scale preservado (SCRFD)
```python
# scrfd.py:224-245
im_ratio = float(img.shape[0]) / img.shape[1]
model_ratio = float(input_size[1]) / input_size[0]
if im_ratio > model_ratio:
    new_height = input_size[1]; new_width = int(new_height / im_ratio)
else:
    new_width = input_size[0]; new_height = int(new_width * im_ratio)
det_scale = float(new_height) / img.shape[0]
resized_img = cv2.resize(img, (new_width, new_height))
det_img = np.zeros((input_size[1], input_size[0], 3), dtype=np.uint8)
det_img[:new_height, :new_width, :] = resized_img
# ... depois: bboxes = bboxes / det_scale
```

### Patch completo do insightface (console_log_patch.py:104-113)
```python
def patch_insightface(get_default_providers, get_model, faceanalysis_init, faceanalysis_prepare, inswapper_init):
    insightface.model_zoo.model_zoo.get_default_providers = get_default_providers
    insightface.model_zoo.model_zoo.ModelRouter.get_model = get_model
    insightface.app.FaceAnalysis.__init__ = faceanalysis_init
    insightface.app.FaceAnalysis.prepare = faceanalysis_prepare
    insightface.model_zoo.inswapper.INSwapper.__init__ = inswapper_init
```
O patch é aplicado conforme o nível de log (`apply_logging_patch(level)`): nível 0/1 → versões patched (TensorRT + silenciar), nível 2 → funções originais.

### Por que o patch do __init__ é necessário
O `patched_inswapper_init` (linhas 74-97) é quase igual ao original, MAS:
- extrai `emap` via `numpy_helper.to_array(graph.initializer[-1])` (mesma coisa),
- **não faz print dos shapes** (o original imprime `inswapper-shape:`) — o log vai para o logger do ReActor em vez do stdout,
- reutiliza `PickableInferenceSession` se passada (suporta multiprocessing).

O `patched_get_model` (linhas 20-38) também omite o print de providers do original (`model_zoo.py:41`) — o ruído no console da WebUI é silenciado. `patched_faceanalysis_init` chama `onnxruntime.set_default_logger_severity(3)` para suprimir warnings internos do runtime.

### Detalhe do emap e a projeção de estilo (inswapper.py:41-53)
```python
def forward(self, img, latent):
    img = (img - self.input_mean) / self.input_std
    pred = self.session.run(self.output_names,
                            {self.input_names[0]: img, self.input_names[1]: latent})[0]
    return pred

def get(self, img, target_face, source_face, paste_back=True):
    aimg, M = face_align.norm_crop2(img, target_face.kps, self.input_size[0])
    blob = cv2.dnn.blobFromImage(aimg, 1.0 / self.input_std, self.input_size,
                                  (self.input_mean, self.input_mean, self.input_mean), swapRB=True)
    latent = source_face.normed_embedding.reshape((1, -1))
    latent = np.dot(latent, self.emap)      # projeta embedding do rosto fonte no espaço do swapper
    latent /= np.linalg.norm(latent)        # re-normaliza
    pred = self.session.run(self.output_names, {self.input_names[0]: blob, self.input_names[1]: latent})[0]
```
**Chave**: o latent do swapper NÃO é o embedding cru — é `embedding @ emap` normalizado. A matriz `emap` vem dentro do ONNX. Isso significa que trocar o modelo de recognition muda o espaço latente e quebra o swap se o emap não for compatível.

### Detalhe do paste_back (inswapper.py:57-104)
```python
fake_diff = bgr_fake.astype(np.float32) - aimg.astype(np.float32)
fake_diff = np.abs(fake_diff).mean(axis=2)   # diff média por pixel
fake_diff[:2, :] = 0; fake_diff[-2:, :] = 0  # zera bordas (2px)
fake_diff[:, :2] = 0; fake_diff[:, -2:] = 0
IM = cv2.invertAffineTransform(M)            # volta para a imagem original
bgr_fake  = cv2.warpAffine(bgr_fake,  IM, (target_img.shape[1], target_img.shape[0]), borderValue=0.0)
img_white = cv2.warpAffine(np.full(...255...), IM, ...)  # máscara branca warpada
fake_diff = cv2.warpAffine(fake_diff, IM, ...)
img_white[img_white > 20] = 255
fake_diff[fake_diff < 10] = 0; fake_diff[fake_diff >= 10] = 255
# erode na máscara branca + dilate no diff + GaussianBlur nos dois
img_mask /= 255; fake_diff /= 255
fake_merged = img_mask * bgr_fake + (1 - img_mask) * target_img.astype(np.float32)
```
**Análise de custo**: os `warpAffine` rodam na resolução ORIGINAL (ex.: 1024×1024), então 4 warps + 2 blurs por swap. Para imagens grandes, o paste_back pode custar tanto quanto a própria inferência do swapper. **Otimização**: recortar a região do rosto (bbox com margem), fazer o paste só nela e re-colocar no lugar.

### Grid de seleção de rosto (max_num)
`scrfd.py:254-272`: quando `max_num > 0`, seleciona os N rostos mais relevantes por uma pontuação que equilibra área e centralidade:
```python
area = (det[:, 2] - det[:, 0]) * (det[:, 3] - det[:, 1])
offsets = np.vstack([(det[:, 0] + det[:, 2]) / 2 - img_center[1],
                     (det[:, 1] + det[:, 3]) / 2 - img_center[0]])
offset_dist_squared = np.sum(np.power(offsets, 2.0), 0)
values = area - offset_dist_squared * 2.0   # peso extra na centralidade
bindex = np.argsort(values)[::-1][0:max_num]
```
**Uso no ReActor**: não passa `max_num`, então detecta todos os rostos; a seleção por índice é feita depois no `get_face_single` (sort por X).

### Comparação: SCRFD vs RetinaFace
O `model_zoo.py` roteia para `RetinaFace` se `len(outputs) >= 5` (qualquer modelo com 5+ outputs). A classe `retinaface.py` é o fallback para modelos mais antigos. O buffalo_l usa SCRFD (`det_10g.onnx`) que tem 10 outputs (fmc=5 com kps). **Se o modelo de detecção for trocado por um RetinaFace clássico, o `det_size` (640×640) continua funcionando mas o decode muda** — manter o modelo original do buffalo_l evita surpresas.

## Análise de performance por cenário (RTX 3060 12GB, estimativa)
| Operação | Provider | ~tempo | Notas |
|---|---|---|---|
| SCRFD detect 640×640 | CUDA | 3-8 ms | domina o analyze_faces |
| SCRFD detect 320×320 | CUDA | 1-3 ms | fallback do ReActor |
| ArcFace embedding 112×112 | CUDA | 1-2 ms | batchável |
| INSwapper 128×128 | CUDA | 2-4 ms | + warpAffine/blur na res. original |
| FaceAnalysis completo (1 rosto) | CUDA | 5-15 ms | detect + embed + gender/age |
| wd14 (WD14 tagger) | CUDA | 15-40 ms | modelo maior (448×448) |
| ReActor swap full (foto 1024) | CUDA | 30-80 ms | detect + swap + enhance |
| swap com mask BiSeNet | CPU+GPU | +20-50 ms | mask generator PyTorch |

## Problemas conhecidos
- **TensorRT exige compilação**: a primeira execução com `TensorrtExecutionProvider` compila o engine (segundos) e pode falhar se os shapes variarem — o ReActor usa det_size fixo para mitigar.
- **`onnxruntime` CPU e GPU não coexistem**: `interrogator.py:129-139` — só um pacote instalado por vez; se não houver `onnxruntime` instalado, instala `onnxruntime-gpu` (via env `ONNXRUNTIME_PACKAGE`).
- **VRAM**: o FaceAnalysis default carrega recognition+landmark+genderage+detection (buffalo_l inteiro). `allowed_modules` reduz o carregamento — mas o ReActor ainda usa genderage para o filtro de rosto.
- **Thread safety**: `session.run` de um mesmo InferenceSession não é seguro chamado de múltiplas threads simultaneamente; o ReActor usa o pool de threads da API apenas para decodificação/enquadramento, não para `run` concorrente (reactor_api.py:104).
- **Modelo baixa na primeira vez**: `ensure_available`/`hf_hub_download` fazem download no primeiro uso — com internet lenta trava o pipeline. Pré-baixar os arquivos para `models/insightface/` evita isso.

## Possíveis otimizações
- **Reusar sessão única**: manter `InferenceSession` global (já feito no ReActor) e NUNCA recriar por chamada.
- **Reduzir det_size dinamicamente**: se a imagem é pequena, 320×320 detecta o mesmo rosto em 1/4 do tempo.
- **Batch de rostos**: `get_feat(list)` já aceita lista — para múltiplos rostos, batchar em vez de loop.
- **Pré-computar anchors**: `center_cache` já cobre; em pipeline próprio, replicar esse cache.
- **Evitar paste_back caro**: para imagem 1024, o warpAffine + blurs são na resolução cheia. Se o alvo for menor (ex. 512), recortar a região do rosto antes do paste.
- **TensorRT engine cache**: compilar uma vez e salvar `.engine` — reusar em execuções seguintes.
- **Half precision**: providers ONNX aceitam `fp16` para modelos com suporte (buffalo_l tem variantes fp16) — menos VRAM e mais rápido em Ampere+.

## Ideias reutilizáveis para MakaiCode / projetos externos
- **Singleton + monkey-patch de providers**: se um projeto usa insightface/onnxruntime, aplicar o mesmo padrão do `console_log_patch.py` permite trocar providers em runtime sem tocar o código da lib.
- **`PickableInferenceSession`**: padrão para multiprocessing — recriar sessão a partir do path evita problemas de fork com recursos CUDA.
- **Cache por hash**: o padrão `SOURCE_IMAGE_HASH`/`SOURCE_FACES` (reactor_swapper.py:538-559) evita re-embedding de imagem inalterada — aplicável a qualquer pipeline de visão.
- **Router por shape**: `ModelRouter` é um pattern elegante para despachar para a classe certa sem registry explícito.
- **Lazy load de modelo**: wd14 só carrega na primeira chamada (`interrogator.py:163`) — bom para startup rápido de UI.
- **Pre-padding com aspect ratio**: `detect` preserva aspect ratio com `det_img[:new_height, :new_width] = resized` e desfaz com `det_scale` — evita distorção de rosto sem pagar crop.
- **`blobFromImages` para batch**: processar N rostos numa única chamada de sessão (ArcFace) é ~N× mais barato que N chamadas.

## Notas sobre fp16/half precision
- `facexlib` aceita `half=True` nos `init_*_model` (detection/parsing) — os modelos PyTorch rodam em fp16 economizando VRAM (~metade). Para ONNX, o suporte depende do grafo (fp16 export).
- O ReActor NÃO usa fp16 no ONNX por padrão — `cv2.dnn.blobFromImage` gera float32. Se precisar, exportar/otimizar o ONNX com `onnxruntime.transformers.float16` e usar providers que suportem.
- Em GPU Ampere+, fp16 pode dobrar o throughput de detecção/embedding — teste com `det_10g_fp16.onnx` se disponível.

## Referências (código real lido)
| Arquivo | Linhas | O que contém |
|---|---|---|
| `insightface/model_zoo/model_zoo.py` | 22-33 | `PickableInferenceSession` (pickle de sessão) |
| `insightface/model_zoo/model_zoo.py` | 35-59 | `ModelRouter.get_model` (roteamento por shape) |
| `insightface/model_zoo/model_zoo.py` | 70-74 | `get_default_providers` (CUDA→CPU) |
| `insightface/model_zoo/scrfd.py` | 72-131 | `SCRFD.__init__`/`_init_vars` (fmc/strides por outputs) |
| `insightface/model_zoo/scrfd.py` | 149-218 | `forward` (blob + decode + center_cache) |
| `insightface/model_zoo/scrfd.py` | 220-273 | `detect` (aspect-ratio pad + NMS + max_num) |
| `insightface/model_zoo/scrfd.py` | 275-303 | `nms` (greedy vetorizado) |
| `insightface/model_zoo/inswapper.py` | 12-44 | `INSwapper.__init__`/`forward` (emap) |
| `insightface/model_zoo/inswapper.py` | 46-104 | `get` (norm_crop2 + latent proj + paste_back) |
| `insightface/model_zoo/arcface_onnx.py` | 19-58 | `ArcFaceONNX` (mean/std por tipo, batch) |
| `insightface/model_zoo/arcface_onnx.py` | 77-85 | `get_feat` (blobFromImages batch) |
| `insightface/app/face_analysis.py` | 23-77 | `FaceAnalysis` (carregamento + get) |
| `insightface/utils/storage.py` | 12-50 | `download`/`ensure_available`/`download_onnx` |
| `sd-webui-reactor-sfw-main/scripts/console_log_patch.py` | 20-113 | monkey-patch providers/TensorRT/log |
| `sd-webui-reactor-sfw-main/scripts/reactor_swapper.py` | 54-58,149-160,385 | singletons + providers |
| `sd-webui-reactor-sfw-main/scripts/reactor_swapper.py` | 538-559 | hash-cache de fonte |
| `sd-webui-wd14-tagger/tagger/interrogator.py` | 117-201 | serving via HF hub + lazy load |

## Verificação prática no ambiente atual
```bash
# Modelos do buffalo_l instalados no webui (ReActor):
ls /run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/webui/models/insightface/buffalo_l/
# → 2d106det.onnx, det_10g.onnx, genderage.onnx, w600k_r50.onnx
# (o inswapper_128.onnx fica em models/insightface/ — vindo do antigo modelo antigo ou baixado)

# Verificar providers disponíveis no venv:
/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/webui/venv/bin/python -c \
  "import onnxruntime as ort; print(ort.get_available_providers())"
```
**Esperado**: `['TensorrtExecutionProvider', 'CUDAExecutionProvider', 'CPUExecutionProvider']` se o ReActor rodou com nível de log < 2 e o onnxruntime-gpu estiver instalado (versão 1.19.2 GPU + 1.23.2 no venv). Ordem da lista reflete a lista do `get_default_providers`.

**Cuidado com dois onnxruntime no venv**: existem `onnxruntime-1.23.2.dist-info` E `onnxruntime_gpu-1.19.2.dist-info`. Isso pode causar conflito de providers (um sobreescreve o outro). Se aparecer `CUDAExecutionProvider` ausente, desinstalar o onnxruntime CPU e manter só o GPU.

## Fluxo de inicialização do ReActor (ordem real)
1. `reactor_globals.py` define os paths (SWAPPER_MODELS_PATH=`models/insightface`, REACTOR_MODELS_PATH=`models/reactor`, FACE_MODELS_PATH=`models/reactor/faces`) e DEVICE (persistido em `last_device.txt`).
2. `console_log_patch.apply_logging_patch(level)` é chamado ANTES de qualquer import de modelo — patcha providers/init do insightface.
3. No import de `reactor_swapper.py`: se CUDA disponível → `PROVIDERS=["CUDAExecutionProvider"]`, senão CPU (linhas 54-58).
4. `FS_MODEL` (inswapper) e `ANALYSIS_MODEL` (buffalo_l, allowed_modules=['detection','genderage']) são criados na primeira carga (linhas 149-160).
5. `ANALYSIS_MODEL.prepare(ctx_id, det_size=(640,640))` configura o SCRFD.

**Importante**: o patch do console_log_patch roda no momento do `import scripts.reactor_sfw` (que importa reactor_swapper). Qualquer extensão que importe insightface DEPOIS já recebe as funções patched.

## Shapes e tarefas dos modelos do buffalo_l
| Arquivo .onnx | Tarefa (taskname) | Input shape | Class roteada |
|---|---|---|---|
| `det_10g.onnx` | detection | dinâmico (640×640) | SCRFD (10 outputs) |
| `w600k_r50.onnx` | recognition | 112×112 | ArcFaceONNX |
| `2d106det.onnx` | landmark | 192×192 | Landmark |
| `genderage.onnx` | attribute | 96×96 | Attribute |
| `inswapper_128.onnx` | — (não do buffalo) | 128×128, 2 inputs | INSwapper |

**Padrão do roteamento**: `len(outputs)>=5` → detector; shape 192 → landmark; 96 → attribute; 128 + 2 inputs → swapper; quadrado ≥112 múltiplo de 16 → recognition.

## O que NÃO se aplica
- **Não é sobre difusão**: aqui o ONNX serve modelos de visão (detect/embed/swap/tag); o pipeline de geração SDXL usa PyTorch (ver `ai-tools/forge-inference.md`).
- **TensorRT provider não é universal**: depende de build do onnxruntime e driver; em dev/CI usar CUDA+CPU.
- **Não usar `set_providers` por chamada**: configurar uma vez na criação da sessão.
- **O `console_log_patch.py` é específico do ReActor**: o patching global do insightface pode quebrar outras extensões que usem a mesma lib — é agressivo.
- **centers_cache não é cache de faces**: é cache de GRID de âncoras do detector — não confundir com cache de resultados de detecção.
