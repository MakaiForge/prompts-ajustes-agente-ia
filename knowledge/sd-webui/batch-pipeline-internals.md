# Pipeline de Geração em Lote — Internals

Manual interno do **método de geração de fotos via Python** usado no projeto IAS (SD WebUI Forge).
Baseado na leitura direta dos scripts reais em `codigo_scripts/stable-diffusion/` (sem modificar nada).

- **Entry point estudado**: `txt2img/lote/betty.sh` → `python3 gerar-lote-reforge.py ...`
- **Script principal**: `txt2img/lote/gerar-lote-reforge.py` (~950 linhas; variante "reforge" do `gerar-lote.py`)
- **Data de análise**: 03/08/2026
- **Checkpoint atual no script**: `reedXXXIllustrious_v150.safetensors` (SDXL, Forge)
- **API usada**: REST `/sdapi/v1/txt2img` (não Gradio), `http://127.0.0.1:7860`

Este doc complementa: `sd-webui/build-prompt.md` (o construtor de payload), `sd-webui/dupla-cfg-regional-reactor.md` (dupla sem ControlNet), `sd-webui/reactor-architecture.md`, `sd-webui/forge-couple-internals.md`, `sd-webui/estouro-cores-negativo.md` e os manuais `extensions/*-internals.md`. Aqui o foco é **o sistema inteiro como ele roda hoje** (o "aplicativo").

---

## Objetivo

Gerar centenas de fotos de alta qualidade em lote, com **validação automática por IA** (WD14),
**correção automática de mãos** (img2img + ADetailer), **troca de rosto por referência** (ReActor),
**separação regional de personagens** (Forge Couple) e **pose guiada** (ControlNet OpenPose), tudo
orquestrado por scripts Python contra a API REST do Forge — deixando a persona fixa (wildcards de
personagem) e variando cena/roupa/posição/ângulo.

## O que o betty.sh de fato faz

```
betty.sh (txt2img/lote/betty.sh:1)
  cd .../txt2img/lote && python3 gerar-lote-reforge.py \
    --count 50 --category solo --personagens betty --cena quarto \
    --roupa todas --positions todas --steps 30 --no-hires --preview 1 --output betyy
```

Interpretação do comando:
- `--category solo` → sem Forge Couple, sem ReActor (a menos que a persona seja `lila`). Posições vindas de `acao/` (18 ações), excluindo as multi-pessoa (`MULTI_PERSON_ACOES`).
- `--personagens betty` → usa `positivo_betty.txt`/`negativo_betty.txt` e wildcards de `personagens/betty/` (primeiro char define a persona).
- `--roupa todas` → ciclo round-robin pelas 8 cores de lingerie + `nua` (`all_roupas = LINGERIE_CORES + ["nua"]`).
- `--positions todas` → ciclo round-robin por todas as ações de `acao/` (`pos_pool[state["done"] % len(pos_pool)]`).
- `--steps 30`, `--no-hires` → 30 steps, sem Hires Fix (mais rápido; ações verticais usam 832x1216).
- `--preview 1` → 1 preview de 8 steps + WD14 por imagem antes de gastar a geração full.
- `--output betyy` → `codigo_scripts/outputs/betyy/`.

Outros entry points: `lila.sh` (idêntico, persona lila), `run.sh` (wrapper `nice -n 10` + `gerar-lote.py`).

---

## Arquitetura — 3 camadas de geração (txt2img/)

O projeto usa **três subsistemas** que compartilham a mesma base (`build_prompt`/`generate_image`):

| Camada | Scripts | Quando usar | Diferencial |
|---|---|---|---|
| **lote/** (principal) | `gerar-lote-reforge.py`, `run.sh`, `betty.sh`, `lila.sh`, `reproduzir-receita-reforge.py`, `analisar-lote.py` | Foto única ou casal, em massa | Preview WD14 + hand-fix + checkpoint + metadados/receita |
| **posicoes/** (28 posições) | `_base.py` + `posicao/gerar.py` + `run.sh` | Pose específica de kamasutra com referência | ControlNet OpenPose + Forge Couple + ADetailer, 3 pesos de CN por posição |
| **duol/** (dupla v2) | `duol/gerar-dupla-v2.py` (+ `gerar-dupla-v2.md` = racional) | **2 personagens distintas** na mesma foto SEM ControlNet | Forge Couple regional + ReActor duplo + refine facial/mãos pós-processo |

Compartilhado: `metadata.py` (WD14 + metadados + receitas .md5) e os wildcards em
`webui/extensions/sd-dynamic-prompts/wildcards/`.

---

## Fluxo do gerar-lote-reforge.py (lote)

`main()` (linha 673):

```
argparse → clampa count(1..10000)/preview(0..20)/hand_fix_retries(0..5)
  ├─ resolve face_ref (ReActor) se --face-ref existe e --no-face ausente
  ├─ cria output_dir (--output ou outputs/lote-<cat>-<data>/)
  ├─ carrega checkpoint se --resume (estado: done/failed/seeds/...)
  ├─ POST /sdapi/v1/options → troca checkpoint (linha 769)
  ├─ LOOP while done < total:
  │    ├─ monta tmpl (args específicos > random_template)
  │    │    └─ --positions todas / --roupa todas / --cena todas → round-robin por %done
  │    ├─ validate_prompt(tmpl) → warnings (não bloqueia)
  │    ├─ seed = --seed ou randint(1,999999999)
  │    ├─ [preview] quick_preview() até N tentativas (8 steps, cfg 5.0, SEM ADetailer e SEM FC)
  │    │    └─ se WD14 acusar BAD_TAGS → próxima seed; se todas falharem → pula (economia)
  │    ├─ build_prompt(steps, seed, tmpl, force_hires, use_lora, face_ref, ...)
  │    ├─ generate_image(params) → POST /sdapi/v1/txt2img (timeout 600s)
  │    ├─ por imagem:
  │    │    ├─ WD14 analisa (metadata.analyze_image_wd14)
  │    │    ├─ [hand-fix] se tags HAND_BAD_TAGS ou YOLO vê mãos → fix_hands() (img2img+ADetailer mão)
  │    │    │    └─ até --hand-fix-retries (default 2); re-analisa a cada passada
  │    │    ├─ save_images() → lote_<ts>_seed<s>_0000.png
  │    │    └─ metadata.save_metadata() → .json (análise) + .md5 (receita) + webui/log/geracoes.json
  │    ├─ checkpoint a cada --checkpoint-interval (default 10)
  └─ clear_checkpoint() + resumo (geradas/falhas/preview puladas/hand-fixed)
```

### Funções-chave (com refs arquivo:linha em `gerar-lote-reforge.py`)

| Função | Linha | Papel |
|---|---|---|
| `detect_hands(img_b64)` | 60 | Conta mãos via `hand_yolov8n.pt` (ultralytics) — gatilho do hand-fix |
| `pos_dir_for(category)` | 121 | Mapeia categoria → pasta de wildcards (solo→`acao/`, lesbian→`sexo/lesbian/kamasutra`...) |
| `read_wildcard(cat, name)` | 136 | Lê wildcard ignorando 1ª linha de comentário `#` |
| `char_file(ch, key)` | 147 | Lê atributo da persona (`cabelo/olhos/...`) |
| `split_pos_neg(tags)` | 159 | Separa `no X` → negativo `(X:1.4)`; resto fica positivo |
| `_load_preset_tab` / `adetailer_tabs` | 174/205 | 3 tabs ADetailer (rosto/olhos/maos) dos JSONs `adetailer-presets/<ch>/` (fallback: universais) |
| `adetailer_fallback_tab` | 220 | Fallback embutido: rosto (denoise 0.3), olhos (0.55), maos=HAND_FIX_TAB |
| `validate_prompt` | 283 | Checa wildcards antes de gastar GPU (só avisa) |
| `quick_preview` | 314 | 8 steps + WD14 → `passed = não há BAD_TAGS` |
| `build_reactor_args` | 349 | alwayson_scripts.reactor (inswapper + CodeFormer + R-ESRGAN) |
| `build_prompt` | 392 | Monta o payload completo (ver abaixo) |
| `generate_image` | 543 | POST txt2img; retorna seed real + imagens base64 |
| `save_images` | 558 | Grava PNG `lote_<ts>_seed<s>_0000.png` |
| `HAND_FIX_TAB` | 569 | Config ADetailer de mãos (hand_yolov8n, conf 0.1, denoise 0.65) |
| `fix_hands` | 581 | img2img com prompt original, denoise 0.2, só tab de mãos |
| `random_template` | 629 | Sorteia persona/cena/roupa/câmera/posição evitando repetir posição |
| `main` | 673 | Orquestrador (loop, preview, hand-fix, checkpoint) |

### Constantes importantes

```python
CHECKPOINT        = "reedXXXIllustrious_v150.safetensors"        # linha 40
LORA_TAGS         = "<lora:Add_Details_v1.2:0.6>, <lora:detail_tweaker_xl:0.4>, <lora:illustriousXL_stabilizer_v1.23:0.8>"  # 44-47
LILA_LORA         = "<lora:lila_v1:0.8>"                          # 48
HAND_BAD_TAGS     = {bad_hands, extra_fingers, missing_fingers, ...}  # 49-55
BAD_TAGS          = {bad_hands, bad_anatomy, extra_fingers, blurry, lowres, ...}  # 95-102
GOOD_TAGS         = {masterpiece, best_quality, perfect_hands, five_fingers}  # 105-107
LINGERIE_CORES    = 8 cores  (86-88)  + "nua"
VERTICAL_ACOES    = {em-pe, ajoelhada, sentada, ...} → formato retrato 832x1216 (91-92)
```

### Parâmetros fixos da geração full (`build_prompt`)

- sampler `Euler a`, steps `max(steps,24)`, cfg 6.5, distilled_cfg 3.5, seed explícita, batch_size (default 1)
- resolução 1024x1024; **832x1216** para ações verticais em solo
- **Hires Fix** (ligado por padrão): `hr_scale 1.5`, upscaler `4x-UltraSharp`, 15 steps 2ª passada, denoise 0.4 (`--no-hires` desliga)
- **ADetailer**: 3 tabs sempre ativos (`alwayson_scripts.ADetailer`), presets por persona
- **Forge Couple** (2 personagens): `prompt = reg0 | reg1`, args `[True, True, "Basic", " | ", "Horizontal", "None", 0.5, None, "< >", False, True]` — tile 0=esquerda, tile 1=direita
- **ReActor** (só se `lila` presente ou `--force-face`): troca o rosto pelo `refs/rosto/lila/...` (inswapper + CodeFormer 0.5 + R-ESRGAN Anime6B)

---

## Montagem de prompt (`build_prompt`, linha 392) — 3 modos

1. **1 personagem** (linha 474-492): `common + [gen_tag + atributos] + roupa`. Sem FC, sem ReActor (salvo lila).
   - `common = LORA_TAGS + estilo + positivo_<ch> + cena + posicao`
   - atributos lidos de `personagens/<ch>/{genero,cabelo,olhos,boca,seios,bunda,pele,maquiagem,acessorios}.txt` (ignora linhas `no X`)
2. **2 personagens** (linha 449-473): **Forge Couple regional**.
   - região 0 = `common + atributos(ch0) + roupa`, região 1 = `atributos(ch1) + roupa` (prefixo `<c>` no comum)
   - `tag_count`/`2girls` presente em cada região → separação forte de identidade
3. **3+ personagens / grupo** (linha 428-448): **SEM Forge Couple** — junta `1girl/1futa` + todos os atributos de todos com `tag_count = Ngirls`. **Limitação atual** (melhorias abaixo).

Negativo: `negativo_<ch>.txt` (persona) ou `negativo.txt` universal — gigante, com pesos (ex. `(extra fingers:1.8)`), bloqueios de cabelo/cor de olho errada, censura, multi-view, bichos (orelhas/rabo), pétalas/flores no rosto, etc.

---

## Sistema de wildcards (o "banco de dados" do sistema)

`webui/extensions/sd-dynamic-prompts/wildcards/` (~320+ arquivos):
- `personagens/<ch>/{genero,cabelo,olhos,boca,seios,bunda,pele,maquiagem,acessorios}.txt` — **identidade fixa** da persona (10 personas: lila, betty, guto, jessica, lila-futa, priscila, lucas, caue, ricardo, caolao)
- `positivo_<ch>.txt` / `negativo_<ch>.txt` — qualidade + anti-artefato + anti-vazamento por persona
- `cena/` (30+), `roupa/` (25+), `acao/` (18 solo), `sexo/lesbian/kamasutra/` (31), `sexo/hetero/`, `sexo/grupo/`, `camera/`
- `estilo.txt` (qualidade universal), `adetailer/` (presets)

Convenção: 1ª linha começando com `#` é comentário e é ignorada (`read_wildcard:136`).

---

## Pipeline de qualidade (o coração do sistema)

1. **Preview barato** (8 steps, cfg 5.0, sem ADetailer/FC) → WD14 (`/tagger/v1/interrogate`, modelo `wd14-convnextv2-v2`, threshold 0.35)
   - se `tags & BAD_TAGS` → nova seed (até N); todas falharam → pula a imagem
2. **Geração full** (30 steps + ADetailer 3 tabs + FC + ReActor + LoRAs)
3. **Hand-fix**: WD14 detecta `HAND_BAD_TAGS` OU `detect_hands` vê mãos → `fix_hands()`:
   - img2img mesmo prompt, denoise **0.2**, só tab ADetailer mão (`hand_yolov8n`, conf 0.1, denoise 0.65)
   - re-analisa; repete até `--hand-fix-retries`
4. **Metadados**: `.json` (análise leve) + `.md5` (receita p/ reprodução) + acumulado `webui/log/geracoes.json`

`metadata.py` (compartilhado): `analyze_image_wd14:36`, `save_metadata:171`, `build_recipe:135`, `save_recipe:154`, `append_accumulated:20`. Compatível com os 3 formatos de resposta do tagger.

---

## Camada posicoes/ (ControlNet OpenPose)

`_base.py` = motor compartilhado:
- `adetailer_tabs():80` — 3 tabs (face/olhos/maos) em formato antigo (lista flat de 11 campos)
- `controlnet_args(ref_b64, weight):88` — `control_model: thibaud_xl_openpose`, `preprocessor: openpose_full`, `control_mode: Balanced`, guidance 0.0→1.0
- `gerar():33` (txt2img + salva), `analisa_wd14():69`

Exemplo real `posicoes/lotus/gerar.py`:
- prompt `reg0 | reg1` com FC (`<c>comum</c> | lila | betty`), ADetailer + ControlNet
- **3 variações de peso CN**: 0.85 (padrão) / 0.95 (forte) / 0.75 (leve+extra) — `cn_weights`
- grava `.md` por foto com prompt, FC, ADetailer e tags WD14
- referência: `--ref <foto da posição>`, skeleton/OpenPose extraído pelo pré-processador

Teste paralelo: `txt2img/DWPose_ControlNet/testar-dwpose.py` — experimenta DWPose **no lugar** dos 3 ADetailers para fixar corpo/mãos (skeleton pré-pronto com `preprocessor: None`).

---

## Camada duol/ (2 personagens SEM ControlNet)

`gerar-dupla-v2.py` importa `gerar-lote-reforge.py` via `importlib` (reuso de `build_prompt`/`generate_image`/`HAND_FIX_TAB`). Pipeline:

1. **Geração**: FC regional (Horizontal esq/dir ou Vertical topo/baixo), ADetailer **só mãos** (face/olhos OFF na geração — evita vazar uma persona na outra)
2. **ReActor duplo pós-processo** (`/reactor/image`):
   - horizontal: `face_index` (0=esq, 1=dir) — confiável pois o ReActor ordena por `bbox[0]`
   - vertical: **recorte-região** (`reactor_swap_region:210`) — corta a metade, swap no recorte (face_index=0) e cola de volta (fix do layout vertical)
   - Lila primeiro (`sorted(chars, key=lambda c: c!="lila")`)
3. **Refine facial regional** (`refine_character_faces:406`): `face_yolov8n` → atribui rosto por metade da imagem (`assign_face_regions:384`) → img2img mascarado do rosto inteiro com prompt facial da persona (denoise 0.35)
4. **Refine de mãos** (`refine_hands:434`): YOLO mãos → img2img mascarado (denoise 0.45)
5. `--verify` desenha bboxes + persona atribuída; `--no-analyze` desliga WD14/YOLO

YOLO com cache de modelo (`get_yolo:134`, device via env `REFORGE_YOLO_DEVICE`, fallback CPU); conversão base64↔cv2 100% em memória.

Racional completo (por que FC e não ControlNet, por que face_index não serve no vertical, decisões de design) em `txt2img/duol/gerar-dupla-v2.md` — já resumido em `sd-webui/dupla-cfg-regional-reactor.md`.

---

## Reprodução de receita

`reproduzir-receita-reforge.py` lê o `.md5` ao lado de qualquer PNG gerado e reconstrói o payload:
- extrai tabs ADetailer de `extra_generation_params` (`rebuild_adetailer`), ReActor opcional
- overrides por CLI: `--seed`, `--prompt`, `--negative-prompt`, `--steps`, `--no-face`
- `--compare` calcula % de pixels diferentes vs o PNG original (diff>8)

---

## Referências (código real lido)

- `codigo_scripts/stable-diffusion/txt2img/lote/betty.sh:1` — entry point do estudo
- `.../gerar-lote-reforge.py` — fluxo completo (linhas acima)
- `.../metadata.py` — WD14 + metadados + receitas
- `.../txt2img/posicoes/_base.py` e `.../posicoes/lotus/gerar.py` — ControlNet + FC + ADetailer por posição
- `.../txt2img/duol/gerar-dupla-v2.py` e `.md` — dupla sem ControlNet (ReActor duplo, refine regional)
- `.../txt2img/DWPose_ControlNet/testar-dwpose.py` — experimento DWPose no lugar dos ADetailers
- `.../docs/` (01..11) — documentação do próprio projeto; `ESTRUTURA-SCRIPTS.md`
- wildcards: `webui/extensions/sd-dynamic-prompts/wildcards/` (personagens, cena, roupa, acao, sexo, camera, estilo, positivo/negativo por persona)
- Extensões (manuais próprios): `extensions/wd14-tagger`, `extensions/adetailer`, `extensions/forge-couple` (internals), `extensions/controlnet`, `extensions/regional-prompter`

## Limitações e caminhos de melhoria (resumo)

1. **3+ personagens sem Forge Couple** (`build_prompt` linha 428): mistura tags de todos sem separação regional → identidade vaza. Caminho: FC com 3 regiões, ou ControlNet `openpose_full` multi-pessoa, ou segmentação.
2. **Hand-fix por texto/máscara** tem limite — modelo de mãos mais forte (e.g. `hand_refiner`, ControlNet `hand_refiner`/`depth`), `--batch-size` maior para mais exemplos, ou inpaint com `inpaint_full_res` + máscara maior.
3. **LoRAs de persona** (lila_v1) para outras personas (betty_v1 etc.) reduziria o custo do ReActor.
4. **Validação pós hand-fix** já existe; falta re-rodar **preview de anatomia** (WD14) também em mãos.
5. **Automação do DWPose** (testar-dwpose) como substituto dos ADetailers para poses complexas.
