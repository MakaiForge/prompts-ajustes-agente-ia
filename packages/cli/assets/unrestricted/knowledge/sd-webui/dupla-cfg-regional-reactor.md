# Dupla com CFG Regional + ReActor (gerar-dupla-v2) — Sem ControlNet

## Objetivo
Gerar duas personagens distintas (ex: Lila + Betty) na MESMA foto sem
ControlNet, usando **Forge Couple (CFG regional)** para separar as regiões,
**ReActor duplo** para colocar o rosto real de cada personagem e
**refinamento facial/maos por YOLO + img2img mascarado** como pos-processo.
A personagem principal (Lila) tem posicao FIXA (protagonista).

Script de referencia: `codigo_scripts/stable-diffusion/txt2img/duol/gerar-dupla-v2.py`

## Conceitos-chave
- **Forge Couple = CFG regional**: cada regiao da imagem recebe um prompt
  proprio via `Region N (Nome):`. Nada de VRAM extra pesada (diferente do
  ControlNet).
- **Ordem das regioes (confirmado na fonte)**:
  - `Horizontal` → fatias de COLUNA: tile 0 = ESQUERDA, tile 1 = DIREITA
    (`webui/extensions/sd-forge-couple/lib_couple/mapping.py`)
  - `Vertical` → fatias de LINHA: tile 0 = TOPO, tile 1 = BAIXO
  - Direcao controlada por `direction == "Horizontal"` (`forge_couple.py`)
- **ReActor = /reactor/image** (API HTTP da extensao builtin):
  - `source_image` (foto de referencia do rosto), `target_image`,
    `source_faces_index=[0]`, `face_index=[n]`, `model`, `face_restorer`,
    `restorer_visibility`, `codeformer_weight`, `device="CUDA"`
- **DESCOBERTA CRITICA — face_index ordena por X**:
  `reactor_swapper.py` faz `sorted(face, key=lambda x: x.bbox[0])[face_index]`.
  Ou seja, o indice e confiavel so para LAYOUT HORIZONTAL (0=esq, 1=dir).
  No layout VERTICAL (topo/baixo) os rostos tem X parecidos e a ordem fica
  instavel → NAO usar face_index no vertical.
- **Fix do vertical**: recortar a metade (topo/baixo), aplicar o ReActor no
  recorte com `face_index=0` (unico rosto) e colar a metade de volta.
- **Atribuicao por posicao, nao por detector**: YOLO (`face_yolov8n.pt`)
  detecta os rostos, mas a atribuicao a cada personagem usa o CENTRO da bbox
  relativo a metade da imagem (cx para horizontal, cy para vertical).

## Como funciona (pipeline do gerar-dupla-v2.py)

1. **resolve_layout()** — decide a ordem fisica das regioes e o face_index
   de cada personagem; a Lila fica sempre na posicao escolhida
   (`--lila-pos direita|esquerda|topo|baixo`).
2. **txt2img** (`/sdapi/v1/txt2img`) com:
   - ADetailer apenas de MAOS na geracao (`HAND_FIX_TAB`) — rosto/olhos OFF
     (evita vazar uma personagem na regiao da outra);
   - Forge Couple com `args[4] = "Vertical"|"Horizontal"`;
   - personagens no prompt na ordem das regioes.
3. **ReActor duplo** pos-processo (Lila primeiro):
   - horizontal → `reactor_swap()` com `face_index`;
   - vertical → `reactor_swap_region()` (recorte+cola).
4. **Refine facial regional** (`refine_character_faces`): face_yolov8n detecta
   → atribui por metade → img2img mascarado (`/sdapi/v1/img2img` com `mask`,
   `inpaint_full_res`) refina o rosto INTEIRO com o prompt facial especifico
   da personagem (denoise 0.35, 20 steps). Um rosto por chamada.
5. **Refine de maos** (`refine_hands`): hand_yolov8n → img2img mascarado
   (denoise 0.45).
6. **Analise**: WD14 (`/tagger/v1/interrogate`) + contagem de rostos/maos.

### Prompt facial por personagem
`face_prompt()` monta "1girl, cabelo, olhos, boca, pele, maquiagem, acessorios,
FACE_QUALITY" a partir dos wildcards de `personagens/<nome>/*.txt`. Trocar o
atributo de uma personagem = editar o wildcard, sem mexer no pipeline.

### Otimizacoes aplicadas (v2.1)
- **Cache de modelos YOLO**: `_YOLO_MODELS` carrega `face_yolov8n.pt` e
  `hand_yolov8n.pt` UMA vez por execucao (nao recarrega a cada deteccao).
- **Device explicito**: env `REFORGE_YOLO_DEVICE` (default `0` = CUDA), com
  fallback automatico para CPU.
- **Imagem 100% em memoria**: `img_b64_decode` usa `cv2.imdecode` +
  `np.frombuffer` (sem arquivo temporario); `img_b64_encode` para o caminho
  inverso.

## Uso
```bash
# horizontal, Lila a direita (padrao)
python3 txt2img/duol/gerar-dupla-v2.py --personagens lila,betty --cena quarto \
    --roupa lingerie-preta --count 2 --steps 30 --generate

# vertical, Lila em cima
python3 txt2img/duol/gerar-dupla-v2.py --personagens lila,betty --div vertical \
    --lila-pos topo --generate

# dry-run (so monta receita, sem GPU)
python3 txt2img/duol/gerar-dupla-v2.py --personagens lila,betty
```
Saidas: fotos em `outputs/dupla2-<ts>/`; receita (prompt + params + seed) em
`duol/<ts>/`.

## Arquivos-chave (referencia)
- `lote/gerar-lote-reforge.py` — base compartilhada (`build_prompt`,
  `generate_image`, `HAND_FIX_TAB`, constantes).
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_swapper.py`
  — linha ~280: `sorted(face, key=lambda x: x.bbox[0])`.
- `webui/extensions-builtin/sd-webui-reactor-sfw-main/scripts/reactor_api.py`
  — `@app.post("/reactor/image")`.
- `webui/extensions/sd-forge-couple/lib_couple/mapping.py` — `basic_mapping`
  (coluna/linha, tile 0 = esq/topo).
- `metadata.py` — `analyze_image_wd14()` (WD14).
- `refs/rosto/{lila,betty}/` — fotos de referencia do ReActor.
- `webui/models/adetailer/face_yolov8n.pt`, `hand_yolov8n.pt`.

## Ideias reutilizaveis
- Separar "quem esta em qual regiao" da "ordem do detector" → sempre
  atribuir bbox pela posicao (centro vs metade), nunca pelo indice do YOLO.
- Quando uma lib ordena objetos (ReActor por X), aproveite essa ordem para
  layouts na MESMA dimensao e recorte a regiao nos demais casos.

## O que NÃO se aplica
- NAO usar ControlNet para dupla (VRAM pesada no SDXL/RTX 3060 12GB e
  resultado ruim nos testes).
- NAO usar ADetailer de rosto/olhos DENTRO da geracao da dupla (vaza
  personagem entre regioes) — face e refinada no pos-processo.
- NAO usar `face_index` do ReActor no layout vertical.
- NAO paralelizar as duas trocas de rosto: o ReForge processa a GPU
  serialmente; paralelizar so cria disputa de VRAM sem ganho.
