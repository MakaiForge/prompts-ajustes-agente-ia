# IAS — Stable Diffusion WebUI Forge

Projeto de geração de imagens com SDXL via Forge WebUI, usando wildcards + Dynamic Prompts + Forge Couple + ADetailer + ReActor.

## Documentação Nova (mais recente)
- `batch-pipeline-internals.md` — **manual interno do pipeline de geração em lote** (o "aplicativo"): `betty.sh` → `gerar-lote-reforge.py` (preview WD14, geração full, hand-fix, ReActor, FC, ADetailer), as 3 camadas `lote/`/`posicoes/`/`duol/`, sistema de wildcards, receitas `.md5` e limitações (3+ personas sem FC)
- `treino-lora-internals.md` — **manual interno do treino de LoRA** (sd-scripts/kohya): fluxo real do `lila_v1` — `gerar-variedade.sh` → `analisar-dataset.py` (WD14 + hash + artefatos) → `montar-treino.py` (balanceado por cena, dedup) → `sdxl_train_network.py` (configs reais, 33 imagens/12 épocas/396 steps, fp8, buckets), instalação em `webui/models/Lora/`, como treinar nova persona (Betty) e armadilhas (caminhos absolutos quebrados, trigger/keep_tokens)
- `extensions/regional-prompter/regional-prompter-internals.md` — **manual interno do Regional Prompter** (dos fontes): keywords `ADDROW`/`ADDCOL`/`ADDBASE`/`ADDCOMM`/`BREAK`, modos Matrix/Mask/Prompt, hook de CrossAttention (Attention) vs reorder de latent + LoRA por região (Latent), máscaras por atenção, Differential rps.py
- `extensions/controlnet/controlnet-internals.md` — **manual interno do ControlNet** (dos fontes, v1.1.455): `controlnet_main_entry`, hook no UNet (12 camadas, escalas 0.825^(12-i), marcação ±1024), forward manual do UNet, `build_model_by_guess`, `ControlNetUnit`, pré-processadores, API REST `/controlnet`, settings globais
- `extensions/dynamic-prompts/dynamic-prompts-internals.md` — **manual interno do Dynamic Prompts** (dos fontes): reescrita de `p.all_prompts`, GeneratorBuilder, combinatorial, Magic Prompt, Jinja2, seeds, wrappers A1111, cache de wildcards (incl. patch local `dp_wildcard_cache_size`)
- `extensions/wd14-tagger/wd14-tagger-internals.md` — **manual interno do WD14 Tagger** (dos fontes): pipeline interrogator, ratings (4 primeiras tags), modelos V1/V2/V3, API `/tagger/v1`, batch placeholders, dbimutils
- `extensions/adetailer/adetailer-internals.md` — **manual interno do ADetailer** (dos fontes): detecção→máscara→inpainting, YOLO/MediaPipe, ADetailerArgs, denoise dinâmico, tokens `[SEP]`/`[SKIP]`/`[PROMPT]`, API REST, XYZ grid, integração ControlNet
- `dupla-cfg-regional-reactor.md` — **dupla de personagens (Lila+Betty) sem ControlNet**: Forge Couple CFG regional + ReActor duplo + refine YOLO/img2img. Descoberta do `face_index` ordenado por X e o fix do layout vertical (recorte-região). Script: `txt2img/duol/gerar-dupla-v2.py`
- `reactor-architecture.md` — **manual interno do ReActor** (dos fontes): arquitetura do `/reactor/image`, como o `face_index` é resolvido, inswapper_128, hash-cache, máscara BiSeNet, classes/funções, otimizações e problemas conhecidos
- `forge-couple-internals.md` — **manual interno do Forge Couple** (dos fontes): patch de atenção, máscaras H/V, tiles img2img, normalização por soma, ordem das regiões, classes/funções, limitações
- `../performance/onnxruntime-model-serving.md` — **manual interno do serving ONNX** (dos fontes): providers, ModelRouter, PickableInferenceSession, SCRFD/ArcFace/INSwapper, singletons, threading
- `../image-processing/opencv-numpy-optimization.md` — **manual interno de processamento de imagem** (dos fontes): dbimutils, blob/normalização, affine/align, máscaras BiSeNet, fusão com feathering
- `estouro-cores-negativo.md` — **estouro de cores por termos raros + pesos altos no negativo** (SDXL/Illustrious): metodologia A/B, pesos seguros ≤1.3, métricas de saturação, `hand_fix_aplicado` vs ADetailer. Caso real: Betty — AB11 58.7% → AB16 3.5% `sat>150`

## Estrutura de Documentação (docs/)

```
docs/
├── index.md                      ← este arquivo (visão geral)
├── plano-wildcards.md           ← plano de expansão completo dos wildcards
├── build-prompt.md              ← função build_prompt() — construtor de payloads para Forge Couple + ADetailer
├── read-wildcard.md             ← função read_wildcard() — leitura de conteúdo de wildcards
├── validate-prompt.md           ← função validate_prompt() — validador pré-geração (CPU-only)
├── quick-preview.md             ← funções quick_preview() + analyze_image_wd14() — preview 8 steps + WD14
├── adetailer-pipeline.md        ← pipeline ADetailer 3 tabs (rosto + olhos + mãos)
├── hires-fix.md                 ← Hires Fix — upscale 1.5x para refinar anatomia
├── group-generation.md          ← geração com 3+ personagens sem Forge Couple
├── wildcard-system.md           ← estrutura completa dos wildcards + inventário de arquivos
├── wd14-filter.md               ← WD14 Tagger — quality filtering com tags automático
├── forge-couple-setup.md        ← configuração do Forge Couple para 2 personagens
├── prompt-transformation.md     ← alteração de prompt DURANTE a geração (técnica [A : B : N])
├── qa-guide-summary.md          ← resumo de erros por cenário + correções implementadas
├── negative-prompt-guide.md     ← pesquisa sobre negative prompts para SDXL (fontes múltiplas)
└── estouro-cores-negativo.md    ← estouro de cores por negativos pesados + metodologia A/B
```
├── scripts/                   ← scripts e templates
│   ├── forge-inferencia.py    ← CLI principal (gen, img2img, refine, list)
│   ├── gerar.py               ← modo interativo (menus)
│   ├── gerar-lote.sh          ← wrapper bash para batch
│   ├── batch/
│   │   ├── gerar-lote.py      ← script de lote (progresso + checkpoint)
│   │   └── .checkpoint.json   ← checkpoint automático (auto)
│   ├── templates/             ← templates Forge Couple + DP
│   │   ├── lila-betty-{quarto,praia,supermercado,shopping,parque}.txt
│   │   ├── lila-solo-quarto.txt
│   │   ├── lila-futa-betty-quarto.txt
│   │   └── guto-lila-quarto.txt
│   └── utils/
│       └── analisar-imagem.py ← WD14 tagger
├── webui/                     ← Forge WebUI (fork A1111)
│   ├── wildcards/             ← templates de prompt (personagens, cena, roupa, etc.)
│   │   ├── adetailer/         ← configs JSON dos tabs do ADetailer
│   │   ├── personagens/       ← características por personagem
│   │   ├── personagem/        ← wildcards genéricos de personagem
│   │   ├── cena/              ← ambientes
│   │   ├── roupa/             ← vestimentas
│   │   ├── acao/              ← poses/ações
│   │   ├── sexo/              ← atos sexuais (lesbian/, hetero/)
│   │   ├── estilo.txt         ← prompt de qualidade universal
│   │   ├── negativo.txt       ← prompt negativo universal
│   │   └── prompt-pack.json   ← pacote de prompts
│   ├── models/
│   │   ├── Stable-diffusion/  ← 5 checkpoints SDXL
│   │   ├── adetailer/         ← 26 modelos ADetailer
│   │   ├── VAE/               ← sdxl_vae, anime VAE
│   │   ├── ControlNet/        ← só SD 1.5 (não compatível SDXL)
│   │   ├── Lora/              ← (vazio — nenhum LoRA instalado)
│   │   └── ESRGAN/            ← upscalers
│   └── extensions/
│       ├── adetailer/         ← ADetailer v26.2.0
│       ├── sd-forge-couple/   ← Forge Couple v6.0.1
│       ├── sd-dynamic-prompts/← Dynamic Prompts
│       ├── sd-webui-controlnet/
│       ├── sd-webui-lcm-sampler/
│       └── sd-webui-wd14-tagger/
├── webui.zip                  ← backup do webui original
├── dist/                      ← (distribuição)
├── +.txt / -.txt              ← (anotações)
└── IA do Cass/                ← (anotações)
```

## Stack

| Item | Especificação |
|------|--------------|
| Engine | Stable Diffusion WebUI Forge (fork A1111) |
| GPU | RTX 3060 12GB (fp8 UNet, Tiled VAE, ~256MB VRAM) |
| Modelo atual | `WAI_NSFW-illustrious_NSFW-illustrious-SDXL_16.safetensors` |
| API | REST `/sdapi/v1/txt2img` (não Gradio) |
| Launcher | `./venv/bin/python -u launch.py --always-offload-from-vram --opt-split-attention --api --listen` |

## Personagens

| Personagem | Gênero | Cabelo | Olhos | Pele |
|-----------|--------|--------|-------|------|
| Lila | 1girl | preto | castanho amendoado | clara |
| Betty | 1girl | loiro | azul marinho | clara |
| Guto | 1boy | castanho | ? |
| Lila-futa | futa | preto | castanho amendoado | clara |

Wildcards em `wildcards/personagens/{nome}/` — cada personagem tem arquivos .txt para: `olhos`, `cabelo`, `boca`, `seios`, `bunda`, `pele`, `maquiagem`, `acessorios`, `genero`.

## Sintaxes de Prompt (todas compatíveis)

| Sintaxe | Função | Extensão |
|---------|--------|----------|
| `__word__` | Wildcard (substituição aleatória de um arquivo .txt) | Dynamic Prompts |
| `[[A\|B\|C]]` | Variação (escolhe um) | Dynamic Prompts |
| `<c:prompt>` | Common Prompt (compartilhado entre regiões) | Forge Couple |
| `<c>` | Continua região sem common novo | Forge Couple |
| `(prompt:peso)` | Atenção/ peso | SD nativo |
| ` \| ` | Separador de regiões Forge Couple | Forge Couple |

### Delimitador Dynamic Prompts

Foi alterado no `config.json` para evitar conflito com `{ }` (pesos SD):

```
dp_parser_variant_start = [[
dp_parser_variant_end = ]]
```

## Sistema de Templates

### Modo Template File (`--template-file`)

Usa um arquivo .txt com sintaxes mistas. O servidor expande tudo:

```
<c:__estilo__, __cena/quarto__, [[ação1|ação2]]> |
<c>, 2girls, 1girl, __personagens/lila/cabelo__, __personagens/lila/olhos__... |
<c>, 2girls, 1girl, __personagens/betty/cabelo__, __personagens/betty/olhos__...
```

Modelo: `templates/lila-betty-quarto.txt`

### Modo Argumentos (`--personagem --roupa --cena --acao`)

O script monta o prompt dinamicamente a partir dos wildcards:

```bash
python3 forge-inferencia.py gen \
  --personagem lila,betty \
  --roupa nua \
  --cena supermercado \
  --acao lesbicas
```

## ADetailer

### Tabs Configurados

Cada tab tem um `.json` em `wildcards/adetailer/` e um `.txt` (documentação):

| Tab | Modelo | Denoising | Uso |
|-----|--------|-----------|-----|
| `rosto` | `face_yolov8n.pt` | 0.35 | Rosto completo, prompt `[SEP]` por personagem |
| `olhos` | `full_eyes_detect_v1.pt` | 0.45 | Apenas olhos, prompt `[SEP]` por personagem |
| `maos` | `hand_yolov8n.pt` | 0.35 | Mãos (evitar dedos extras/faltando) |
| `vagina` | `pussyV2.pt` | 0.35 | Genitália |

### Modelos ADetailer Disponíveis (26)

`models/adetailer/` contém:
- `full_eyes_detect_v1.pt` — melhor para olhos (2024, 2000 imagens treino)
- `Eyes.pt` — modelo antigo (substituído)
- `PitEyeDetailer-v2-seg.pt` — alternativa olhos (segmentação)
- `face_yolov8n.pt` / `face_yolov8s.pt` / `face_yolov9c.pt` — rostos
- `hand_yolov8n.pt` / `hand_yolov8s.pt` / `hand_yolov9c.pt` — mãos
- `pussyV2.pt` / `vagina-v4.2.pt` — genitália
- `adetailer_nipples_segm_v20` / `female-breast-v4.7.pt` — seios
- `person_yolov8m-seg.pt` / `person_yolov8n-seg.pt` — corpo inteiro
- `cockAndBallDetection2D_v20.pt` — pênis
- `assdetailer-seg.pt` — nádegas
- `deepfashion2_yolov8s-seg.pt` — roupas
- `ntd11_anime_nsfw_segm_v5-variant1.pt` — anime NSFW generalista

### Prompt `[SEP]` para Múltiplos Personagens

Tags `rosto` e `olhos` usam `[SEP]` no prompt para separar instruções por personagem. O ADetailer aplica a parte correta em cada bounding box baseado na posição (Left to Right). Exemplo `olhos.json`:

```
Lila → (almond shaped brown eyes:1.3), castanho eyes, red eyeshadow, eyelashes visible...
[SEP]
Betty → (marine blue eyes:1.3), deep blue eyes, pink eyeshadow, eyelashes visible...
```

## Scripts

Todos em `$HOME/Desktop/estudo/`:

### `forge-inferencia.py`

CLI completa com subcomandos:

```
gen           — txt2img com template stacking
img2img       — img2img com imagem de entrada
refine        — refina imagem existente com Forge Couple + ADetailer
list          — lista templates disponíveis
```

Flags principais:
- `--template-file` — arquivo de template bruto (FC + DP + wildcards)
- `--negative-file` — arquivo de negativo (opcional)
- `--adetailer` — ativa ADetailer
- `--adetailer-tabs rosto,olhos` — filtra tabs específicos
- `--personagem lila,betty` — personagens (separados por vírgula)
- `--roupa` / `--cena` / `--acao` — templates
- `--hires` — ativa Hires Fix
- `--steps` / `--cfg` / `--sampler` / `--seed` — parâmetros de geração
- `--checkpoint` — troca checkpoint

### `gerar.py`

Versão interativa com menus numerados (personagem, cena, roupa, ação, ADetailer). Ideal para testar sem lembrar argumentos.

### `analisar-imagem.py`

Usa WD14 Tagger via API para extrair tags de uma imagem PNG.

## Comandos Mais Usados

```bash
# Gerar com template (recomendado)
python3 forge-inferencia.py gen \
  --template-file templates/lila-betty-quarto.txt \
  --adetailer --adetailer-tabs rosto,olhos

# Gerar modo tradicional
python3 forge-inferencia.py gen \
  --personagem lila,betty \
  --roupa nua \
  --cena supermercado \
  --acao lesbicas \
  --adetailer --adetailer-tabs rosto,olhos

# Gerar com seed fixa + batch
python3 forge-inferencia.py gen \
  --template-file templates/lila-betty-quarto.txt \
  --adetailer --adetailer-tabs rosto,olhos \
  --seed 42 --batch 4

# LOTE — gerar varias imagens com randomizacao
python3 batch/gerar-lote.py --count 50 --category lesbian --steps 41
# ou pelo wrapper:
./gerar-lote.sh --count 100 --category hetero

# Retomar lote interrompido
python3 batch/gerar-lote.py --resume

# Modo interativo
python3 gerar.py

# Analisar imagem
python3 analisar-imagem.py outputs/sd_*.png
```

## Wildcards — Estrutura Completa

```
wildcards/
├── acao/             ← ~18 poses (deitada, sentada, cachorrinho, lesbicas, etc.)
├── adetailer/        ← 4 .json + 4 .txt (config dos tabs ADetailer)
├── cena/             ← 30 ambientes
│   ├── quarto, praia, supermercado, shopping, parque  (originais)
│   ├── rua, calcada, beco, estacionamento, telhado    (urbanos)
│   ├── varanda, escada, elevador, corredor, vestiario (urbanos)
│   ├── igreja, escola, academia, biblioteca, cinema   (comerciais)
│   ├── cozinha, banheiro, sala, quintal, lavanderia   (domesticos)
│   └── piscina, debaixo-dagua, jardim, floresta, montanha (naturais)
├── personagem/       ← genéricos (cabelo, olhos, boca, etc.)
├── personagens/      ← 10 personagens
│   ├── lila/         ← 1girl, cabelo preto, olhos castanhos
│   ├── betty/        ← 1girl, cabelo loiro, olhos azuis
│   ├── guto/         ← 1boy, cabelo castanho
│   ├── lila-futa/    ← futa, lila com penis
│   ├── priscila/     ← 1girl, ruiva, olhos verdes, sardas
│   ├── jessica/      ← 1girl, cabelo rosa, olhos violeta
│   ├── caue/         ← 1boy, cabelo preto cacheado, barba
│   ├── caolao/       ← 1boy, careca, tatuagens, musculoso
│   ├── lucas/        ← 1boy, loiro, olhos azuis, magro
│   └── ricardo/      ← 1boy, grisalho, barba grisalha
├── roupa/            ← 25 roupas
│   ├── nua, lingerie-preta, lingerie-branca, bikini, camisola  (originais)
│   ├── jeans, saia-curta, vestido, social, uniforme            (dia a dia)
│   ├── transparente, couro, latex, fio-dental, meia-arrastao   (sensuais)
│   ├── cosplay, fantasia, esportivo, praia-roupa, pijama       (fantasia)
│   └── empregada, enfermeira, professora, policial, militar    (tema)
├── sexo/
│   ├── lesbian/      ← 8 + 30 posições kamasutra
│   │   └── kamasutra/  ← tesoura, 69, cadeirinha, strap-on, etc.
│   ├── hetero/       ← 5 + 30 posições kamasutra
│   │   └── kamasutra/  ← missionario, cowgirl, doggy, lotus, etc.
│   ├── futanari/     ← 20 posições
│   │   └── (futa-frontal, futa-costas, futa-oral, etc.)
│   └── fetiche/      ← 20 posições
│       ├── mijando-pe, mijando-joelhada, chuva-dourada       (watersports)
│       ├── defecando-agachada, comendo, espalhando           (scat)
│       ├── algemadas, vendadas, cordas, spanking, dominacao  (bdsm)
│       ├── bukkake, inflation-vaginal, inflation-anal        (inflation)
│       └── gravida, lactancia, publico                       (outros)
├── estilo.txt        ← prompt qualidade universal
├── negativo.txt      ← prompt negativo universal
├── memoria/          ← logs de geração
└── prompt-pack.json  ← pacote de prompts
```

## Forge Couple — Como Funciona

O Forge Couple divide a imagem em regiões de atenção (não é máscara pixel). Cada região recebe um prompt completo.

### Modo Basic

Config nos `alwayson_scripts`:
- Separador: ` | ` (pipe-espaço-pipe)
- Direção: Horizontal
- Common Parser: `< >` (usa `<c:...>` e `<c>`)
- Background: None (sem região global)
- Include Definitions in Prompt: True

### Exemplo de Template

```
<c:__estilo__, __cena/quarto__, [[ação1|ação2]]> |
<c>, 2girls, 1girl, __personagens/lila/cabelo__, __personagens/lila/olhos__, ... |
<c>, 2girls, 1girl, __personagens/betty/cabelo__, __personagens/betty/olhos__, ...
```

1ª linha: common prompt (compartilhado) + região Lila  
2ª linha: `<c>` (herda common) + região Betty

## Config.json (Dynamic Prompts)

```json
{
  "dp_parser_variant_start": "[[",
  "dp_parser_variant_end": "]]"
}
```

## Mudanças Realizadas

### 29/07/2026 — Correção path VAE

**Problema**: Montagem do disco trocou de `752b4c56` para `095b808c`. `config.json` apontava VAE path pra montagem antiga.

**Solução**: Corrigido `forge_additional_modules[0]` e `tagger_hf_cache_dir` para `095b808c`.

### 29/07/2026 — Delimitador DP + Symlink Wildcards

**Problema**: Dynamic Prompts usava `{}` que conflitava com `{peso}` do SD. Wildcards não eram encontrados.

**Solução**:
1. `config.json`: `dp_parser_variant_start = [[`, `dp_parser_variant_end = ]]`
2. Symlink: `ln -s webui/wildcards/ extensions/sd-dynamic-prompts/wildcards/`

### 30/07/2026 — ADetailer Olhos Aprimorado

**Problema**: Olhos sem detalhes, sem cílios, sem separação por personagem.

**Solução** (3 mudanças):
1. Modelo: `Eyes.pt` → `full_eyes_detect_v1.pt` (detecta pares, 2000 imagens treino)
2. Denoising: 0.3 → 0.45 (mais liberdade pra ADetailer adicionar detalhes)
3. Prompt: Adicionado `[SEP]` igual ao `rosto.json` — Lila recebe olhos castanhos + sombra vermelha, Betty recebe olhos azuis + sombra rosa. Ambos com `eyelashes visible`, `upper eyelid visible`.

### 30/07/2026 — Expansão completa dos wildcards (~190+ arquivos)

Criado plano em `docs/plano-wildcards.md` e implementado:
- **Cena**: 5 → 30 locais (rua, igreja, cozinha, piscina, floresta, etc.)
- **Roupa**: 5 → 25 vestimentas (couro, latex, cosplay, uniformes, etc.)
- **Kama Sutra Lésbico**: 0 → 30 posições (tesoura, 69, cadeirinha, strap-on, etc.)
- **Kama Sutra Hétero**: 5 → 30 posições (missionario, cowgirl, doggy, lotus, etc.)
- **Kama Sutra Futanari**: 0 → 20 posições (futa-frontal, futa-oral, futa-dupla, etc.)
- **Fetiche**: 0 → 20 posições (watersports, scat, bdsm, inflation, etc.)
- **Personagens**: 4 → 10 (+ Priscila, Jéssica, Cauê, Caolão, Lucas, Ricardo)
- **Script de lote**: `batch/gerar-lote.py` com progresso, checkpoint, randomização
