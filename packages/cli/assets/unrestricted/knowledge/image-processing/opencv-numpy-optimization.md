# OpenCV + NumPy — Otimização de Pipeline de Imagem (Dos Fontes Reais)

## Objetivo
Documentar os padrões de alto desempenho para manipulação de imagem (OpenCV + NumPy) encontrados nos fontes reais do ambiente: wd14-tagger (`dbimutils.py`), insightface (SCRFD, face_align, inswapper), facexlib (align_crop_face_landmarks, paste_face_back) e ReActor. Foco em: carga/descarga de imagens sem vazamento de memória, pré-processamento (blob, normalização, aspect-ratio padding), transformações geométricas (affine/warp), máscaras e fusão, e onde cada operação gasta tempo. Complementa `performance/onnxruntime-model-serving.md` (que foca no serving) — aqui o foco é a CAMADA de processamento de imagem em si.

Fontes analisadas:
- `webui/extensions/sd-webui-wd14-tagger/tagger/dbimutils.py` (54) — smart_imread, smart_24bit, make_square, smart_resize
- `venv/lib/python3.10/site-packages/insightface/utils/face_align.py` (103) — norm_crop, estimate_norm, SimilarityTransform
- `venv/lib/python3.10/site-packages/insightface/model_zoo/inswapper.py` (105) — paste_back, máscara de fusão
- `venv/lib/python3.10/site-packages/insightface/model_zoo/scrfd.py` (348) — aspect-ratio padding, blobFromImage
- `venv/lib/python3.10/site-packages/facexlib/utils/face_utils.py` (250) — align_crop_face_landmarks, paste_face_back
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_mask.py` (176) — mask BiSeNet, cv2.blur
- `webui/extensions/sd-webui-wd14-tagger/tagger/interrogator.py` (202) — conversão PIL→numpy→BGR

## Conceitos-chave
- **OpenCV usa BGR, PIL usa RGB**: a conversão é `img[:, :, ::-1]` (slicing numpy, quase grátis) — nunca `cv2.cvtColor` quando só inverte canais.
- **`blobFromImage(s)`**: empacota imagem(ens) HWC uint8 → NCHW float32 (mean/std aplicados) num único buffer contíguo — a forma mais rápida de alimentar ONNX/PyTorch.
- **Aspect-ratio padding**: preservar a proporção do rosto com resize + pad de zeros (em vez de stretch) evita distorção e mantém o `det_scale` para desfazer depois.
- **`np.clip(255 * pred, 0, 255).astype(np.uint8)`**: padrão de dequantização float→uint8 com saturação (evita wraparound).
- **Reflect padding + blur para fusão**: o facexlib usa `np.pad(..., 'reflect')` + `cv2.boxFilter` para gerar bordas suaves em crops de rosto.
- **Máscara de fusão (feathering)**: `mask * fake + (1 - mask) * original` com máscara erodida/dilatada + GaussianBlur — o "segredo" do paste sem costura.
- **`imdecode` vs PIL**: `cv2.imdecode(np.frombuffer(data, np.uint8), flag)` decodifica direto de bytes (sem arquivo intermediário). O ReActor API usa `PIL.Image.open(io.BytesIO(b))`; `imdecode` é a alternativa OpenCV.

## Como funciona

### 1. Carga inteligente de imagem (`dbimutils.py:8-28`)
```python
def smart_imread(img, flag=cv2.IMREAD_UNCHANGED):
    if img.endswith(".gif"):
        img = Image.open(img); img = img.convert("RGB")
        img = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    else:
        img = cv2.imread(img, flag)
    return img
```
- GIFs são tratados via PIL (cv2.imread não lê animação); demais formatos direto por `cv2.imread`.
- `smart_24bit` (linhas 18-28): normaliza qualquer imagem para BGR uint8:
  - uint16 → `(img / 257).astype(np.uint8)` (257 = 65535/255, divisão exata);
  - grayscale 2D → `cv2.cvtColor(GRAY2BGR)`;
  - BGRA → funde transparência: pinta de branco onde `alpha == 0` e `cvtColor(BGRA2BGR)`.

### 2. Quadrado com padding e resize adaptativo (`dbimutils.py:31-54`)
```python
def make_square(img, target_size):
    old_size = img.shape[:2]
    desired_size = max(old_size, (target_size, target_size))[1]  # maior lado
    delta_w = desired_size - old_size[1]; delta_h = desired_size - old_size[0]
    top, bottom = delta_h // 2, delta_h - (delta_h // 2)
    left, right = delta_w // 2, delta_w - (delta_w // 2)
    new_im = cv2.copyMakeBorder(img, top, bottom, left, right, cv2.BORDER_CONSTANT, value=[255,255,255])

def smart_resize(img, size):
    if img.shape[0] > size:
        img = cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA)    # downscale → AREA
    elif img.shape[0] < size:
        img = cv2.resize(img, (size, size), interpolation=cv2.INTER_CUBIC)   # upscale → CUBIC
```
**Regra de ouro**: `INTER_AREA` para reduzir (evita aliasing), `INTER_CUBIC`/`LINEAR` para ampliar. Usar AREA para upscale gera artefatos; usar LINEAR para downscale perde qualidade.
**Detalhe**: padding branco [255,255,255] — para wd14 a "cor de fundo" importa (tags são influenciadas pelo fundo).

### 3. Normalização para batch ONNX (`interrogator.py:173-191`)
```python
# alpha → white
image = image.convert('RGBA')
new_image = Image.new('RGBA', image.size, 'WHITE')
new_image.paste(image, mask=image)
image = new_image.convert('RGB')
image = np.asarray(image)
image = image[:, :, ::-1]                     # RGB → BGR (gratuito)
image = dbimutils.make_square(image, height)
image = dbimutils.smart_resize(image, height)
image = image.astype(np.float32)
image = np.expand_dims(image, 0)              # (1, H, W, 3)
# model.run com input (1, H, W, 3) float32 0-255
```
- **Não normaliza por /255 aqui**: o wd14 espera float32 0-255 (o modelo faz o pré-processo interno). Sempre conferir o pré-processo esperado pelo modelo antes de normalizar.
- PIL→numpy→BGR→square→resize→float32→batch: todo o pipeline em ~10 linhas, todo vetorizado.

### 4. Aspect-ratio padding com det_scale (SCRFD, `scrfd.py:224-245`)
```python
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
# depois: bboxes / det_scale  → coordenadas no espaço original
```
- O resize preserva proporção; o pad com zeros preenche o restante. Todas as coordenadas de bbox/kps voltam com `/ det_scale`.
- **Custo**: resize da imagem cheia + cópia em `det_img` (alocação). Para 640×640 ≈ poucos ms.

### 5. Alinhamento de rosto por landmarks (`face_align.py:6-35`)
```python
arcface_dst = np.array([[38.2946, 51.6963], [73.5318, 51.5014],
                        [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]])

def estimate_norm(lmk, image_size=112, mode='arcface'):
    if image_size % 112 == 0:
        ratio = float(image_size) / 112.0; diff_x = 0
    else:
        ratio = float(image_size) / 128.0; diff_x = 8.0 * ratio
    dst = arcface_dst * ratio; dst[:, 0] += diff_x
    tform = trans.SimilarityTransform(); tform.estimate(lmk, dst)
    M = tform.params[0:2, :]
    return M

def norm_crop2(img, landmark, image_size=112, mode='arcface'):
    M = estimate_norm(landmark, image_size, mode)
    warped = cv2.warpAffine(img, M, (image_size, image_size), borderValue=0.0)
    return warped, M
```
- **`dst` fixo**: o alvo são os landmarks padronizados do ArcFace. `SimilarityTransform.estimate` resolve rotação/escala/translação (least-squares).
- **`warpAffine` com `M` 2×3**: um único affine faz alinhamento + crop + resize. borderValue=0 → pixels fora viram preto.
- **O mesmo `M` é usado para o caminho de volta** (`invertAffineTransform`).

### 6. Fusão com máscara suave (inswapper `paste_back`, `inswapper.py:57-104`)
```python
fake_diff = np.abs(bgr_fake.astype(np.float32) - aimg.astype(np.float32)).mean(axis=2)
fake_diff[:2, :] = 0; fake_diff[-2:, :] = 0; fake_diff[:, :2] = 0; fake_diff[:, -2:] = 0
IM = cv2.invertAffineTransform(M)
bgr_fake  = cv2.warpAffine(bgr_fake,  IM, (w, h), borderValue=0.0)
img_white = cv2.warpAffine(np.full((h0, w0), 255, np.float32), IM, (w, h), borderValue=0.0)
fake_diff = cv2.warpAffine(fake_diff, IM, (w, h), borderValue=0.0)
img_white[img_white > 20] = 255
fake_diff[fake_diff < 10] = 0; fake_diff[fake_diff >= 10] = 255
# erode no img_mask (kernel k = max(mask_size//10, 10))
# dilate no fake_diff (kernel 2×2)
# GaussianBlur nos dois (kernels ímpares derivados de mask_size)
fake_merged = img_mask * bgr_fake + (1 - img_mask) * target_img.astype(np.float32)
```
**Pipeline de fusão sem costura**:
1. Diff de cor entre fake e original → área "diferente" vira máscara candidata.
2. Máscara branca warpada define o limite do rosto.
3. Erosão na máscara (encolhe a área de aplicação) + dilatação no diff (expande a área de mudança) + GaussianBlur (borda suave).
4. Blend ponderado.

### 7. Crop com reflect-padding e blur (facexlib `align_crop_face_landmarks`, `face_utils.py:31-187`)
- Calcula um retângulo orientado a partir de landmarks de olhos/boca (linhas 91-114).
- **Shrink** para rostos grandes (linhas 118-125): `if qsize/output_size*0.5 > 1`, reduz a imagem antes de crop.
- **Pad** (linhas 137-161): se `enable_padding`, `np.pad(..., 'reflect')` + máscara de distância para o centro + `cv2.boxFilter` (blur) — os pixels de borda "vazam" para dentro suavemente (estilo FFHQ).
- **Affine** (linhas 163-175): `cv2.estimateAffinePartial2D(quad, template, method=cv2.LMEDS)` + `warpAffine` com borderValue cinza (135,133,132).
- `paste_face_back` (linhas 190-208): inverte o affine, cria máscara de um, erode para remover borda preta, blur radial — mesmo conceito de feathering do inswapper.

### 7b. Retângulo orientado via landmarks (face_utils.py:91-116)
```python
eye_avg = (eye_left + eye_right) * 0.5
eye_to_eye = eye_right - eye_left
eye_to_mouth = mouth_avg - eye_avg
# x: half width do retângulo (direção perpendicular aos olhos)
x = eye_to_eye - np.flipud(eye_to_mouth) * [-1, 1]     # gira 90° no sentido horário
x /= np.hypot(*x)                                        # normaliza
x *= max(np.hypot(*eye_to_eye) * 2.0, np.hypot(*eye_to_mouth) * 1.8)  # escala
y = np.flipud(x) * [-1, 1]                               # y perpendicular a x
c = eye_avg + eye_to_mouth * 0.1                         # centro ligeiramente abaixo
quad = np.stack([c - x - y, c - x + y, c + x + y, c + x - y])  # 4 vértices
qsize = np.hypot(*x) * 2                                 # lado do quadrado
```
- **Método FFHQ**: geometria de um quadrado orientado pela linha dos olhos → crop em perspectiva plana (não usa o affine do ArcFace). Suporta 5/68/98 landmarks (linhas 68-89).
- `shrink_ratio` distorce altura/largura (padrão (1,1)) — o ReActor passa `shrink_ratio=1.6` via FaceArea → crop maior.
- **O `quad` é a matéria-prima do affine**: `estimateAffinePartial2D(quad, template)` mapeia o quadrado arbitrário para um quadrado de referência (transform_size).

### 7c. `paste_face_back` — fusão com máscara de distância (face_utils.py:190-208)
```python
inv_restored = cv2.warpAffine(face, inverse_affine, (w, h))          # volta pro lugar
mask = np.ones((face_h, face_w, 3), dtype=np.float32)
inv_mask = cv2.warpAffine(mask, inverse_affine, (w, h))              # máscara de "um"
inv_mask_erosion = cv2.erode(inv_mask, np.ones((2, 2), np.uint8))    # remove borda preta
inv_restored_remove_border = inv_mask_erosion * inv_restored
total_face_area = np.sum(inv_mask_erosion) // 3                      # área ≈ soma de pixels
w_edge = int(total_face_area ** 0.5) // 20                           # tamanho da borda ~ raiz/20
erosion_radius = w_edge * 2
inv_mask_center = cv2.erode(inv_mask_erosion, np.ones((erosion_radius, erosion_radius), np.uint8))
blur_size = w_edge * 2
inv_soft_mask = cv2.GaussianBlur(inv_mask_center, (blur_size + 1, blur_size + 1), 0)
img = inv_soft_mask * inv_restored_remove_border + (1 - inv_soft_mask) * img
```
**Padrão interessante**: `w_edge` é calculado da ÁREA do rosto (`total_face_area**0.5 // 20`) → o feathering escala com o tamanho do rosto automaticamente. Erode encolhe a máscara para que o blur não "vaze" rosto sobre fundo; o GaussianBlur com kernel ímpar `blur_size+1` gera a transição suave.

### 7d. `compute_increased_bbox` e `get_valid_bboxes` (face_utils.py:6-28)
```python
def compute_increased_bbox(bbox, increase_area, preserve_aspect=True):
    width, height = right-left, bot-top
    if preserve_aspect:
        # aumenta o lado menor para manter proporção
        width_increase  = max(increase_area, ((1 + 2*increase_area)*height - width) / (2*width))
        height_increase = max(increase_area, ((1 + 2*increase_area)*width - height) / (2*height))
    else:
        width_increase = height_increase = increase_area
    return (left - width_increase*width, top - height_increase*height, ...)
def get_valid_bboxes(bboxes, h, w):
    # clamp nas bordas da imagem
```
- `compute_increased_bbox` expande a bbox proporcionalmente (usado para incluir contexto no restorer). `preserve_aspect` garante que a área extra é suficiente nas duas dimensões (não só no menor lado).
- `get_valid_bboxes` é o clamp barato (max/min) — evita indexing fora dos limites sem `try/except`.

### 7e. `img2tensor` (facexlib/utils/misc.py:30-56)
```python
def img2tensor(imgs, bgr2rgb=True, float32=True):
    def _totensor(img, bgr2rgb, float32):
        if img.shape[2] == 3 and bgr2rgb:
            if img.dtype == 'float64':
                img = img.astype('float32')
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)   # cvtColor (BGR→RGB)
        img = torch.from_numpy(img.transpose(2, 0, 1))   # HWC → CHW (view)
        if float32:
            img = img.float()
        return img
```
- **Converte via `cvtColor` + `transpose(2,0,1)`** (não `::‑1`): aqui precisa virar tensor CHW — o `transpose` é uma VIEW (não copia), mas o `cvtColor` já copiou.
- Usado pelo ReActor no BiSeNet: `img2tensor(face_image.astype("float32")/255.0, float32=True)` → depois `normalize((0.5,0.5,0.5),(0.5,0.5,0.5))` e `.unsqueeze(0).to(device)`.

### 8. Máscara BiSeNet no ReActor (`reactor_mask.py`)
- `apply_face_mask(swapped, original, face, entire_mask_image)` instancia `BiSeNetMaskGenerator` DENTRO da função (linha 55) — recria o modelo PyTorch a cada chamada (ver otimização abaixo).
- Processa 512×512 (`RESIZE_SHAPE`), gera máscara de segmentação, expande a bbox do rosto (`compute_increased_bbox` com `increase_area=0.3`), recorta a região, `cv2.blur` kernel 12×12 na borda da máscara, e faz `composite` via `Image.composite` (linhas 76, 96-102).
- `enhance_image_and_mask` (reactor_swapper.py:240,247) usa o resultado para restorer apenas dentro da máscara.

### 8b. BiSeNetMaskGenerator em detalhe (`bisenet_mask_generator.py:12-86`)
```python
def generate_mask(self, face_image, face_area_on_image, affected_areas, mask_size, use_minimal_area, fallback_ratio=0.25):
    face_image = face_image.copy()
    face_image = face_image[:, :, ::-1]                     # BGR → RGB para o modelo
    if use_minimal_area:
        face_image = MaskGenerator.mask_non_face_areas(face_image, face_area_on_image)
    h, w, _ = face_image.shape
    if w != 512 or h != 512:
        rw = (int(w * (512 / w)) // 8) * 8                  # resize com múltiplo de 8!
        rh = (int(h * (512 / h)) // 8) * 8
        face_image = cv2.resize(face_image, dsize=(rw, rh))
    face_tensor = img2tensor(face_image.astype("float32") / 255.0, float32=True)
    normalize(face_tensor, (0.5, 0.5, 0.5), (0.5, 0.5, 0.5), inplace=True)
    face_tensor = torch.unsqueeze(face_tensor, 0).to(shared.device)
    with torch.no_grad():
        face = self.mask_model(face_tensor)[0]
    face = face.squeeze(0).cpu().numpy().argmax(0).copy().astype(np.uint8)
    mask = self.__to_mask(face, affected_areas)
    if mask_size > 0:
        mask = cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=mask_size)
    if w != 512 or h != 512:
        mask = cv2.resize(mask, dsize=(w, h))
    return mask
```
**Detalhes técnicos valiosos**:
- **Resize múltiplo de 8** (linhas 38-41): `(int(w*(512/w))//8)*8` — na prática redimensiona para 512 (rw = 512 porque w*512/w = 512 e 512 é múltiplo de 8). O `//8*8` garante compatibilidade com o downsample do BiSeNet (strides 8/16/32).
- **Normalização [-1,1]**: `img2tensor(float32/255)` + `normalize(mean=0.5, std=0.5)` → faixa [-1, 1], requisito do modelo de parsing.
- **`argmax(0)` sobre 19 classes**: o modelo de parsing BiSeNet (num_class=19) retorna logits por pixel; `argmax` vira o mapa de classe.
- **`__to_mask`** (linhas 68-86): converte o mapa de classes em máscara branca/preto selecionando classes: **1-13 = face** (keep_face), **14 = neck**, **17 = hair**, **18 = hat**.
- **`dilate`** (linha 55): expande a máscara com kernel 5×5 `iterations=mask_size` — o "mask_size" da UI do ReActor.
- **`mask_non_face_areas`** (`mask_generator.py:21-29`): zera tudo fora da bbox do rosto ANTES da segmentação — guia o modelo para só marcar a região relevante.
- **`calculate_mask_coverage`** (`mask_generator.py:31-35`): fração de pixels não-preto — usado para fallback se a máscara for pequena (código de fallback está comentado, linhas 60-64).

### 8c. `apply_face_mask` real (reactor_modules/reactor_mask.py:53-76)
```python
def apply_face_mask(swapped_image: np.ndarray, target_image: np.ndarray,
                    target_face, entire_mask_image: np.ndarray) -> np.ndarray:
    logger.status("Correcting Face Mask")
    mask_generator = BiSeNetMaskGenerator()                 # CARO: recarrega o modelo PyTorch
    face = FaceArea(target_image, Rect.from_ndarray(np.array(target_face.bbox)),
                    1.6, 512, "")                           # face_size=512, pad=1.6
    face_image = np.array(face.image)
    process_face_image(face)                                # debug overlay (não afeta output)
    face_area_on_image = face.face_area_on_image
    mask = mask_generator.generate_mask(
        face_image,
        face_area_on_image=face_area_on_image,
        affected_areas=["Face"],                            # só classe de rosto
        mask_size=0,
        use_minimal_area=True                               # zera fora da bbox antes
    )
    mask = cv2.blur(mask, (12, 12))                         # borda suave
    larger_mask = cv2.resize(mask, dsize=(face.width, face.height))   # volta pro tamanho do rosto
    entire_mask_image[face.top:face.bottom, face.left:face.right] = larger_mask  # acumula
    result = Image.composite(Image.fromarray(swapped_image),
                             Image.fromarray(target_image),
                             Image.fromarray(entire_mask_image).convert("L"))
    return np.array(result)
```
**Padrões reais**:
- `FaceArea(..., pad=1.6, face_size=512)`: o crop do rosto usa fator 1.6× da bbox e target 512 (mesmo do `RESIZE_SHAPE`).
- `use_minimal_area=True` faz o BiSeNet ver SÓ a bbox (resto zerado em preto) → máscara precisa sem vazamento.
- `mask_size=0` + `cv2.blur((12,12))`: aqui o feathering é blur puro (não dilata), ao contrário do `generate_mask` genérico que dilata.
- `Image.composite` com máscara "L": as duas imagens PIL são combinadas por pixel da máscara — mas PIL opera em RGB (BGR do OpenCV é trocado silenciosamente = bug sutil; o array final vem de `np.array(result)` com canais como o PIL entrega).

**Custo do `BiSeNetMaskGenerator()`**: `init_parsing_model` carrega BiSeNet 512 (torch) + resolve device. Para vários rostos (grid/multiple), instanciar por face é o maior desperdício. Solução: singleton/memoização por processo.

### 8d. Rotação, dilate/erode e máscaras utilitárias (reactor_mask.py:79-176)
```python
def rotate_array(image: np.ndarray, angle: float) -> np.ndarray:
    if angle == 0: return image
    h, w = image.shape[:2]
    M = cv2.getRotationMatrix2D((w // 2, h // 2), angle, 1.0)
    return cv2.warpAffine(image, M, (w, h))

def _dilate(arr, value):                                     # MORPH_RECT
    return cv2.dilate(arr, cv2.getStructuringElement(cv2.MORPH_RECT, (value, value)), iterations=1)
def _erode(arr, value):
    return cv2.erode(arr, cv2.getStructuringElement(cv2.MORPH_RECT, (value, value)), iterations=1)
def dilate_erode(img, value):
    if value == 0: return img
    arr = np.array(img)
    arr = _dilate(arr, value) if value > 0 else _erode(arr, -value)
    return Image.fromarray(arr)

def mask_to_pil(masks, shape):                               # tensor (N,H,W) → PIL "L"
    return [to_pil_image(masks[i], mode="L").resize(shape) for i in range(n)]

def create_mask_from_bbox(bboxes, shape):                    # retângulos → máscaras L
    ...
    mask_draw.rectangle(bbox, fill=255)
```
- `correct_face_tilt(angle)` (linhas 96-100): `abs(angle) > 40` (ou >180 → 360-angle) decide se vale rotacionar a face antes do swap.
- **Mudança de domínio PIL↔numpy**: cada helper converte (`np.array(img)` → operação → `Image.fromarray`). Multiplicar isso por face penaliza; ideal manter um domínio só.

### 9. Decode base64 (API do ReActor)
- `reactor_api.py:133-139`: recebe `image` como base64 string, decodifica com `api.decode_base64_to_image` (PIL `Image.open(io.BytesIO(base64.b64decode(b)))`).
- Retorna `api.encode_pil_to_base64(result)`.
- **Alternativa OpenCV**: `cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), cv2.IMREAD_COLOR)` — pula a criação do objeto PIL.

## Estruturas de dados
- **`M` (2×3 float32)**: matriz affine de alinhamento (SimilarityTransform) — usada pra ida e, invertida, pra volta.
- **`det_scale` (float)**: fator do resize do detector — desfaz as coordenadas pro espaço original.
- **`mask`/`fake_diff`/`img_mask` (float32 H×W)**: máscaras de fusão — sempre em float32 antes do blend para não perder precisão.
- **blob (NCHW float32)**: `cv2.dnn.blobFromImage` → `(1, 3, H, W)` contíguo.
- **`quad` (4×2)**: vértices do retângulo orientado de crop (facexlib).

## Exemplos reais de código (dos fontes)

### Decode de bytes sem arquivo temporário
```python
# Padrão (ReActor API): PIL
image = PIL.Image.open(io.BytesIO(b64decode(data))).convert("RGB")
# Alternativa OpenCV:
image = cv2.imdecode(np.frombuffer(b64decode(data), np.uint8), cv2.IMREAD_COLOR)
```

### Fusão RGBA em fundo branco
```python
new_image = Image.new('RGBA', image.size, 'WHITE')
new_image.paste(image, mask=image)
image = new_image.convert('RGB')
```

### Inverter affine para colar de volta
```python
IM = cv2.invertAffineTransform(M)
warped = cv2.warpAffine(face, IM, (img_w, img_h))
```

### Dequantização saturando
```python
bgr_fake = np.clip(255 * img_fake, 0, 255).astype(np.uint8)[:, :, ::-1]
```

## Análise de performance por operação (imagem 1024², RTX 3060 — CPU-bound, estimativa)
| Operação | Tempo | Notas |
|---|---|---|
| `img[:, :, ::-1]` (RGB→BGR) | <0.1 ms | view, sem cópia real |
| `np.asarray(PIL)` | ~1-3 ms | conversão PIL→numpy |
| `cv2.resize` 1024→640 (AREA) | ~1-3 ms | |
| `make_square` + pad | ~1 ms | copyMakeBorder |
| `cv2.dnn.blobFromImage` | ~1-2 ms | aloca NCHW |
| `cv2.warpAffine` 112×112 | <1 ms | crop/align |
| `warpAffine` na imagem cheia (1024) | ~2-4 ms | paste_back |
| `GaussianBlur` 5×5 na imagem cheia | ~2-5 ms | |
| `Image.composite` (PIL) 1024² | ~5-10 ms | usado no mask ReActor |
| BiSeNet mask 512 (PyTorch GPU) | 20-50 ms | modelo inteiro |

**Conclusão**: para um swap único, o custo de processamento de imagem (~10-30 ms) é comparável à inferência ONNX (~30-80 ms). Para LOTE, o paste_back na imagem cheia por item soma rápido — vale recortar a região do rosto antes.

## Problemas conhecidos
- **`cv2.imread` não lê GIF/WebP animado**: usar PIL como fallback (`dbimutils.smart_imread`).
- **`np.asarray(PIL)` pode compartilhar memória**: se a imagem PIL vier de um `Image.open` não convertido, o buffer pode ser readonly → `astype(np.uint8)` força cópia. Converter explicitamente evita surpresa.
- **`uint16 → /257`**: divisão inteira perde 1 LSB; para imagens 16-bit HDR preferir `// 256` com saturação ou scaling por 65535.
- **`Image.composite` é PIL, não OpenCV**: no ReActor a composição da máscara é via PIL (lento para muitas chamadas); `cv2.bitwise_and`/blend numpy é alternativa.
- **Blobs não são uint8**: `blobFromImage` devolve float32 — não indexar como imagem.

## Possíveis otimizações
- **Cachear o BiSeNet**: instanciar `BiSeNetMaskGenerator` uma vez (fora de `apply_face_mask`) economiza a carga do modelo a cada swap com máscara.
- **Recortar região antes do paste_back**: aplicar warpAffine/blend só na bbox do rosto (+margem), depois colar de volta — reduz o custo na imagem cheia.
- **Evitar `np.zeros` redundantes**: `det_img[:new_height, :new_width] = resized` já aloca; reusar buffer se tamanho constante.
- **`cvtColor` vs `::‑1`**: para conversão RGB↔BGR usar slicing; `cvtColor` só quando há espaço de cor real (gray, HSV, etc.).
- **Batch de normalize**: normalizar em lote com broadcasting numpy antes do `session.run`.

## Ideias reutilizáveis para MakaiCode / projetos externos
- **Pipeline de carga uniforme** (`smart_imread` + `smart_24bit`): uma função que normaliza QUALQUER entrada (path/PIL/numpy/gif/16-bit/alpha) para BGR uint8 — ótimo para um `ImageLoader` centralizado.
- **Aspect-ratio padding com escala reversível**: padrão `det_scale` do SCRFD — resize+pad sem distorção, desfazível por divisão.
- **Feathering genérico**: `mask * a + (1 - mask) * b` com máscara erodida/dilatada + blur — reutilizável em qualquer composição de imagem.
- **`estimate_norm`/`norm_crop2`**: alinhamento facial por 5 landmarks + affine único — reutilizável em qualquer lib que precise normalizar faces.
- **Reflect-padding + boxFilter para bordas**: padrão FFHQ para suavizar crops — útil para sprites/texturas com borda.

## O que NÃO se aplica
- **Não é GPU-heavy**: quase todas as operações aqui são CPU (OpenCV/numpy); só o BiSeNet (PyTorch) e a inferência usam GPU. Não confundir com otimização de CUDA.
- **`smart_24bit` assume imagem decodificada**: não funciona com caminhos de arquivo.
- **O `paste_back` do inswapper é específico**: é um heuristic de fusão por diff; não substitui blending profissional (Poisson) quando qualidade máxima importa.
- **Não usar `INTER_NEAREST` em resize de imagem natural**: só para máscaras binárias/maps.
- **PIL↔OpenCV na MESMA pipeline**: misturar `Image.composite` (PIL) com `warpAffine` (OpenCV) alterna espaço de memória (numpy↔PIL) — se der, manter um único backend.
- **Não assumir que `cv2.estimateAffinePartial2D` == `estimate_norm`**: o primeiro resolve do quad orientado (FFHQ), o segundo é SimilarityTransform para o alvo fixo do ArcFace — dois alinhamentos diferentes com o mesmo nome genérico "affine".
