# Playbook: Pipeline ComfyUI CAS (gerar-lote e módulos)

## Objetivo
Roteiro passo-a-passo para rodar o pipeline de geração de fotos portado para o ComfyUI (`codigo_scripts/comfyui/`), com a lógica de decisão de cada etapa: preview + QA WD14, geração full, hand-fix, checkpoint/resume e metadados. Referência detalhada em `ai-tools/comfyui-cas-setup.md`.

## Pré-requisitos
- ComfyUI rodando (`curl http://127.0.0.1:8188/system_stats` responde)
- Venv `~/comfyui-venv` com deps: `onnxruntime pandas opencv-python ultralytics requests pillow`
- Modelos via `extra_model_paths.yaml` (checkpoint `reedXXXIllustrious_v150.safetensors`, LoRAs, YOLOs em `webui/models/adetailer/`)
- Wildcards em `webui/extensions/sd-dynamic-prompts/wildcards/` (NUNCA criados/copiados pelo pipeline)
- WD14: 1º uso baixa o ONNX do HuggingFace (~300MB, cache `~/.cache/comfyui_cas/wd14/`)

## Passo 1 — Subir o ComfyUI
```bash
nohup ~/comfyui.sh > /tmp/opencode/comfyui.log 2>&1 &
sleep 10 && curl -s http://127.0.0.1:8188/system_stats | head -c 200
# esperado: {"system": {... "comfyui_version": "0.29.2" ...}, "devices": [...RTX 3060...]}
```

## Passo 2 — Teste manual (sem lote)
```python
import sys, base64, io
sys.path.insert(0, "/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/codigo_scripts/comfyui")
import comfyapi, grafos
from PIL import Image

graph = grafos.build_txt2img_graph(
    checkpoint="reedXXXIllustrious_v150.safetensors",
    prompt="1girl, blonde hair, portrait, masterpiece", negative="low quality",
    width=1024, height=1024, seed=12345, steps=8, cfg=5.0,
    sampler="euler_ancestral", scheduler="karras",
    loras=[("Add_Details_v1.2", 0.6, 0.6)])
q = comfyapi.queue_prompt(graph)
entry = comfyapi.wait_prompt(q["prompt_id"], timeout=300)
for n in comfyapi.get_outputs(entry).values():
    for img in n.get("images", []):
        b64 = comfyapi.fetch_image_b64(img["filename"], img.get("subfolder", ""), img.get("type", "output"))
        Image.open(io.BytesIO(base64.b64decode(b64))).save("/tmp/teste.png")
```
Se falhar com 400: ler `node_errors` (quase sempre nome de modelo sem extensão — `grafos.model_name()` resolve).

## Passo 3 — Lote completo
```bash
cd /run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/codigo_scripts/comfyui
~/comfyui-venv/bin/python gerar-lote.py --count 50
~/comfyui-venv/bin/python gerar-lote.py --count 10 --category solo --personagens lila --cena quarto --roupa lingerie-branca
~/comfyui-venv/bin/python gerar-lote.py --count 20 --category lesbian --preview 1
~/comfyui-venv/bin/python gerar-lote.py --count 5 --category hetero --personagens lila,guto --hires
~/comfyui-venv/bin/python gerar-lote.py --resume          # retoma do .checkpoint.json
~/comfyui-venv/bin/python gerar-lote.py --no-hand-fix --no-lora --no-hires
```

### CLI completa
| Flag | Default | Descrição |
|---|---|---|
| `--count N` | 50 | nº de imagens (1–10000) |
| `--category` | lesbian | solo \| lesbian \| hetero \| futanari \| grupo |
| `--steps N` | 30 | steps full (min 30; menor é elevado) |
| `--hires` / `--no-hires` | on | Hires 1.5x latent + 2º KSampler 15 steps denoise 0.4 |
| `--personagens` | sorteado | ex.: `lila,betty`; `--roupa todas` rotaciona 9 roupas; `--position X`, `--positions a,b`, `--positions todas`, `--camera todas` |
| `--preview N` | 0 | N tentativas de preview (8 steps, CFG 5, WD14) antes do full; falhou → nova seed; N tentativas → pula imagem |
| `--no-lora` | off | sem Add_Details/detail_tweaker/stabilizer (+lila_v1 se Lila) |
| `--no-hand-fix` | off | desliga a correção de mãos |
| `--hand-fix-retries N` | 2 | máx. de passadas de hand-fix |
| `--hand-fix-denoise F` | 0.45 | denoise da passada de mãos |
| `--resume` | off | continua do `.checkpoint.json` (mesma categoria) |
| `--checkpoint-interval N` | 10 | salva checkpoint a cada N imagens |
| `--api-url URL` | 127.0.0.1:8188 | override da base (funciona: defaults resolvidos em runtime) |

## Lógica de decisão por imagem (o "porquê" de cada etapa)
1. **Template**: sorteado por categoria (personagens fixos por categoria; cena/roupa/camera sorteados; posição sorteada evitando as 3 últimas). Se flags explícitas → usa elas (`--positions todas` cicla; `--roupa todas` cicla lingerie+nua).
2. **Validação pré-geração** (0s): personagens têm pasta? cena/roupa/posição/camera existem? Apenas warnings — não bloqueia.
3. **Preview (opcional)**: grafo de 8 steps CFG 5 sem Hires → WD14 local (threshold 0.35) → `BAD_TAGS` ∩ tags: se alguma tag ruim → nova seed; se esgotar tentativas → **pula a imagem** (lógica: prever erro antes de gastar 35 steps).
4. **Full**: 30+ steps, CFG 6.5, Euler a/karras, 1024×1024 (retrato 832×1216 para `em-pe/ajoelhada/sentada/sentada-aberta/sentada-seios/tirando-calcinha` solo), Hires se ligado.
5. **QA pós-geração**: WD14 de novo; se `HAND_BAD_TAGS` (mãos ruins) → hand-fix.
6. **Hand-fix**: detecta mãos (`hand_yolov8n.pt`, conf 0.3, pad 40) → máscara diluída/borrada → sobe imagem + máscara (`/upload/image`) → img2img com `VAEEncodeForInpaint` (grow_mask_by=6), prompt de mãos perfeitas + negativo de mãos, denoise 0.45, 20 steps → re-analisa; até N retries.
7. **Persistência**: PNG + `.json` (schema antigo) + `.md5` (receita) ao lado; append em `log/geracoes.json`; checkpoint a cada 10.

## Estrutura de saída
```
codigo_scripts/comfyui/
├── outputs/lote-<categoria>-<data>/
│   ├── lote_<ts>_seed<seed>_0000.png
│   ├── lote_<ts>_seed<seed>_0000.json   (metadados)
│   └── lote_<ts>_seed<seed>_0000.md5    (receita p/ reproduzir)
├── log/geracoes.json                    (acumulado p/ analisar-lote)
└── .checkpoint.json                     (resume)
```

## Recuperação de falhas
- **Lote caiu no meio**: `--resume` lê `.checkpoint.json` (categoria tem que bater) e continua do contador.
- **Imagem falhou**: conta `failed` e segue (não quebra o lote).
- **Preview falhou N vezes**: `preview_skipped += 1`, pula.
- **Hand-fix falhou (YOLO sem detecção ou erro de rede)**: salva a imagem original e segue (contador de hand-fix não incrementa).

## O que NÃO se aplica
- Não usar enquanto o ComfyUI não responder (o script aborta com instrução de subir o app).
- Não roda no venv do Forge (`webui/venv`, Python 3.10) — os scripts esperam o venv `~/comfyui-venv`.
- Sem ADetailer/ReActor/ControlNet: estes fluxos não existem no port (documentado em comfyui-cas-setup.md).
- Analisar-lote.py antigo lê `log/geracoes.json` — o schema foi mantido compatível de propósito; o port dos analisadores é o próximo passo (analisar-lote, analisar-imagem, gerar.py, gerar-img2img, inpaint, gerar-referencias).
