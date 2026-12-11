# WD14 Tagger — Manual Interno Completo (fontes: sd-webui-wd14-tagger-master)

## Objetivo
Documentar em profundidade o funcionamento do WD14 Tagger (fork Akegarasu) lendo os fontes reais: arquitetura de classes, pipeline de preprocessamento de imagem, vocabulário de tags, ratings, API REST, modo batch e modelos disponíveis. Complementa `sd-webui/wd14-filter.md` (uso via API para quality filtering) e `sd-webui/sd-webui-wd14-tagger.md` (visão geral) — aqui o foco é o FUNCIONAMENTO INTERNO dos fontes.

## Conceitos-chave
- **Interrogation**: processo de analisar uma imagem e gerar tags no formato booru. O modelo retorna confiança (0..1) para cada tag do vocabulário; tags acima do threshold são retornadas.
- **Ratings**: os 4 primeiros itens do CSV de tags são ratings — `general`, `sensitive`, `questionable`, `explicit` (em `interrogator.py:196-200`). Retornados separadamente de tags regulares.
- **Vocabulário**: `selected_tags.csv` vindo do HuggingFace junto do modelo (`interrogator.py:108,153`). Colunas: `tag_id`, `name`, `category` (0=general, 4=rating).
- **Modelos**: arquivos ONNX + CSV baixados do HuggingFace (SmilingWolf). V2 (convnextv2, vit, swinv2, moat, convnext) e V3 (eva02, vit-large, swinv2, convnext).
- **Preprocessamento**: alpha→branco, RGB→BGR, make_square (padding branco) + smart_resize para o tamanho do modelo (`interrogator.py:170-186`, `dbimutils.py`).
- **Batch**: glob recursivo, renomeação com placeholders `[name]`, `[extension]`, `[hash:algo]`, `[output_extension]`, ação em conflito (ignore/copy/append/prepend), deduplicação de tags.

## Como funciona

### Pipeline de interrogação (interrogator.py:155-202)
```python
# 1. Se modelo não carregado, carrega (lazy)
if not hasattr(self, 'model') or self.model is None:
    self.load()

# 2. Descobre o tamanho de entrada esperado pelo modelo ONNX
_, height, _, _ = self.model.get_inputs()[0].shape  # ex.: (1, 448, 448, 3)

# 3. Alpha → fundo branco (imagens RGBA transparentes viram fundo branco)
image = image.convert('RGBA')
new_image = Image.new('RGBA', image.size, 'WHITE')
new_image.paste(image, mask=image)
image = new_image.convert('RGB')

# 4. PIL RGB → NumPy → OpenCV BGR (inverte canais)
image = np.asarray(image)
image = image[:, :, ::-1]

# 5. make_square (padding branco p/ quadrado) + smart_resize (INTER_AREA p/ down, INTER_CUBIC p/ up)
image = dbimutils.make_square(image, height)
image = dbimutils.smart_resize(image, height)
image = image.astype(np.float32)
image = np.expand_dims(image, 0)  # batch=1

# 6. Inferência ONNX
input_name = self.model.get_inputs()[0].name
label_name = self.model.get_outputs()[0].name
confidents = self.model.run([label_name], {input_name: image})[0]

# 7. Junta confianças com os nomes das tags
tags = self.tags[:][['name']]
tags['confidents'] = confidents[0]

# 8. Separa ratings (primeiros 4) das tags regulares
ratings = dict(tags[:4].values)   # general/sensitive/questionable/explicit
tags = dict(tags[4:].values)
return ratings, tags
```

### Pós-processamento de tags (interrogator.py:25-73)
`postprocess_tags()` recebe o dict de tags+confianças e aplica, NESTA ordem:
1. **additional_tags**: adiciona tags extras com confiança 1.0 (`tags[t] = 1.0`)
2. **Filtro**: mantém só `c >= threshold` e que não estão em `exclude_tags`
3. **Ordenação**: por confiança (desc) ou alfabética (`sort_by_alphabetical_order`)
4. **replace_underscore**: `tag_` → `tag ` (espaços), exceto em `replace_underscore_excludes` (ex.: kaomojis `^_^`)
5. **escape_tag**: escapa caracteres especiais para uso no prompt (usa `re_special` de `modules.deepbooru`) — necessário para tags com `(` `)` `,` etc.
6. **add_confident_as_weight**: transforma em `(tag:confiança)` — nota: a confiança vira peso do prompt, e o valor pode ser >1.0 com V3

Default do threshold: **0.35** (API e UI). Vocabulário V3 tem milhares de tags.

### Modelos disponíveis (utils.py:13-86)
`refresh_interrogators()` registra 18 modelos, todos ONNX. Recomendações por contexto:
| Família | Modelos | Perfil |
|---|---|---|
| V3 (dataset 2024) | `wd-eva02-large-tagger-v3`, `wd-vit-large-tagger-v3`, `wd-swinv2-v3`, `wd-convnext-v3`, `wd-vit-v3` | Mais precisos, dataset mais recente. `eva02-large` é o topo em F1 |
| V2 (dataset 2022) | `wd14-convnextv2-v2`, `wd14-moat-v2`, `wd14-vit-v2`, `wd14-swinv2-v2`, `wd14-convnext-v2` | Maturidade e estabilidade |
| V1 (WD 1.4 original) | `wd14-vit`, `wd14-convnext` | Legado |

Perfil de desempenho (do autor, ver `docs/what-is-wd14-tagger.md`):
- **SwinV2**: melhores métricas, mas lento e pesado em VRAM
- **ConvNext**: sweet spot (bom perfs/boas métricas)
- **ViT**: mais rápido; métricas levemente inferiores
- **eva02-large (V3)**: melhor precisão do conjunto V3

### Providers ONNX (interrogator.py:129-153)
```python
providers = ['CUDAExecutionProvider', 'CPUExecutionProvider']
if use_cpu:  # se 'all' ou 'interrogate' em cmd_opts.use_cpu
    providers.pop(0)
self.model = InferenceSession(str(model_path), providers=providers)
```
O modelo baixa automaticamente do HF (hf_hub_download) na 1ª execução. Se `onnxruntime` não estiver instalado, instala via `run_pip` usando `ONNXRUNTIME_PACKAGE` (default `onnxruntime-gpu`).

### API REST (api.py) — 2 endpoints, prefixo `/tagger/v1`
1. `POST /tagger/v1/interrogate`
```json
{
    "image": "<base64>",
    "model": "wd-eva02-large-tagger-v3",
    "threshold": 0.35
}
```
→ Resposta: `{"caption": {rating: X, tag: Y, ...}}` — ratings e tags MISTURADOS no mesmo dict (api.py:74-81).

2. `GET /tagger/v1/interrogators` → `{"models": ["wd14-convnext", ...]}`

Auth: se `--api-auth` configurado, exige HTTP Basic (compare_digest). Uso do `queue_lock` garante uma inferência por vez.

### Modo Batch (ui.py:86-208)
- Glob padrão: adiciona `*` se o path não terminar em `*` (ui.py:91-95)
- Suporta `**/*` recursivo (ui.py:115)
- Filtra extensões suportadas pelo PIL (ui.py:107-111)
- Nome de saída com placeholders (ui.py:140-146, format.py):
  - `[name]` — nome do arquivo sem extensão
  - `[extension]` — extensão original
  - `[hash:sha1]` (qualquer algoritmo hashlib) — hash do arquivo (evita duplicatas)
  - `[output_extension]` — extensão de saída
- Conflito com caption existente: `ignore` (pula), `copy` (substitui), `append`, `prepend` (ui.py:156-181)
- `Remove duplicated tag`: deduplica com OrderedDict preservando ordem (ui.py:183-191)
- `Save with JSON`: salva `[ratings, tags]` como JSON além do .txt (ui.py:198-201)
- `Unload model after running`: libera VRAM no fim (ui.py:205-206)

### UI (ui.py) — Tabs
- **Single process**: upload de imagem → tags + ratings exibidos, botões de copiar para txt2img/img2img
- **Batch from directory**: glob + opções acima
- **Presets**: salva/restaura configurações como JSON em `presets/*.json` (preset.py) — caminho das componentes é derivado dos labels do Gradio (ex.: `Batch from directory/Input directory`)
- **Interrogator selector**: dropdown com refresh
- **Threshold slider** (0..1, default 0.35), additional/exclude tags, sort alfabético, confident-as-weight, underscore→espaço (default ON), escape brackets, unload após rodar

### Inicialização (scripts/tagger.py)
```python
Image.init()  # registra TODAS as extensões do PIL (senão só PNG)
ImageFile.LOAD_TRUNCATED_IMAGES = True  # tolera imagens truncadas
script_callbacks.on_app_started(on_app_started)  # registra API
script_callbacks.on_ui_tabs(on_ui_tabs)          # registra aba Tagger
```

### dbimutils.py — utilidades de imagem
- `smart_imread`: GIF vira RGB; senão `cv2.imread` com `IMREAD_UNCHANGED`
- `smart_24bit`: uint16→uint8 (`/257`), escala de cinza→BGR, BGRA→BGR com alpha como fundo branco
- `make_square(img, target)`: padding branco (BORDER_CONSTANT) p/ quadrado do tamanho max(old_size, target)
- `smart_resize(img, size)`: INTER_AREA ao reduzir, INTER_CUBIC ao ampliar (sem upscale se já for menor)

## Ideias reutilizáveis
- **Quality filtering** no pipeline de lote: rodar `POST /tagger/v1/interrogate` pós-geração e filtrar por ratings/tags (ver `wd14-filter.md`). Ex.: imagem que não atinge `rating:explicit` ou que contém `bad_hands`/`blurry` acima do threshold pode ser descartada/regenerada.
- **Integração em scripts Python** (`gerar-lote-reforge.py`): usar a API do tagger para decidir se a 2ª passada de fix (hands) deve disparar — WD14 é o oráculo de qualidade.
- **Threshold por finalidade**: 0.35 default (recall razoável); 0.5 p/ precisão; 0.2 p/ mais recall (mais tags, mais ruído). Para tags de personagem, threshold mais alto evita confusão de identidade.
- **`add_confident_as_weight`** transforma confiança em peso de prompt — útil para converter imagens em prompts com peso proporcional à confiança.
- **Modelo V3 (eva02-large)** é o mais preciso para quality filtering quando VRAM permite.

## O que NÃO se aplica
- **Não é um gerador** — apenas analisa imagens. Não confundir com DeepDanbooru (mais antigo, menos preciso) — o WD14 V3 é o recomendado.
- **Ratings no modo batch JSON**: os ratings e tags são salvos como `[ratings, tags]` separados (ui.py:199), MAS na resposta da API são mesclados em `caption` (api.py:74-81) — cuidado ao ler o JSON.
- **Não faz tag de personagens específicos** — o modelo retorna tags de características e personagens conhecidos do dataset; não garante consistência de identidade do seu personagem custom.
- **Limitação de `escape_tag`**: o escaping é feito só se marcado; sem ele, tags com `(` `)` quebram o prompt.
- **Cuidado com `replace_underscore`**: tags multi-palavra perdem o underscore (ex.: `black_hair` → `black hair`), o que é correto para prompts, mas altera o identificador se usado em dataset de treino.
