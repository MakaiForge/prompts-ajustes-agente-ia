# ComfyUI CAS — Setup, API e Port do Pipeline Forge

## Objetivo
Documentação COMPLETA do ComfyUI instalado no PC do usuário (portable em `/run/media/cas/`), da camada de automação via API REST e do port de `codigo_scripts/stable-diffusion/` (pipeline Forge) para `codigo_scripts/comfyui/`. Inclui o raciocínio de cada decisão, os valores de paridade com o Forge, o comportamento real da API (validação, polling, erros) e troubleshooting. Serve para: consertar, estender e reproduzir o pipeline sem precisar re-descobrir nada.

## Conceitos-chave
- **ComfyUI portable** (Windows portable rodando no Arch Linux): servidor web + motor de execução de grafos. Sem `.bat`/`.exe` — roda direto com o Python de um venv Linux.
- **API REST** (`POST /prompt`, `GET /history`, `POST /upload/image`, `GET /view`, `GET /system_stats`): o pipeline inteiro automatizado é um *cliente* desses endpoints — nenhuma extensão/custom node é usada.
- **Grafos JSON**: a unidade de trabalho é um dict `{nó: {"class_type": ..., "inputs": {...}}}` onde entradas são valores ou referências `[nome_do_no, índice_da_saida]`.
- **Validação estrita da API**: nomes de modelo são validados contra a lista real de arquivos — `lora_name` exige a extensão (`Add_Details_v1.2.safetensors`, não `Add_Details_v1.2`). O mesmo vale para checkpoint, VAE, upscaler etc.
- **extra_model_paths.yaml**: o ComfyUI monta a lista de modelos APONTANDO para as pastas do webui — não há cópia de modelos; os dois apps compartilham `webui/models/`.
- **Paridade de parâmetros**: o port preserva exatamente os valores do pipeline Forge (Euler a → `euler_ancestral` + `karras`, steps≥30, CFG 6.5, preview 8 steps CFG 5.0, LoRAs, negativo universal).
- **Substituições locais**: WD14 e YOLO rodam no próprio PC via onnxruntime/ultralytics — nada disso depende do Forge estar ligado.
- **Diferenças intencionais**: Forge Couple (prompt regional) e ADetailer não existem no ComfyUI nativo — o port funde o prompt e usa máscara YOLO local para hand-fix.

## Hardware / Ambiente (verificado)
| Item | Valor |
|---|---|
| SO | Arch Linux (pacote manual do portable) |
| GPU | NVIDIA RTX 3060 12GB (`cuda:0`, cudaMallocAsync) |
| Driver | 610.43.03 (CUDA 13.3) |
| Python do venv | 3.14.6 |
| PyTorch | 2.11.0+cu128 |
| ComfyUI | 0.29.2 (frontend 1.47.11) |
| Porta | 8188 (listens em 0.0.0.0) |

Caminhos que NUNCA mudam:
- App: `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/ComfyUI_windows_portable/ComfyUI/`
- Venv: `~/comfyui-venv`
- Script de subida: `~/comfyui.sh` (= `cd <app> && exec ~/comfyui-venv/bin/python main.py --listen "$@"`) e `run_linux.sh` dentro do app
- Modelos: `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/webui/models/`
- Pipeline antigo: `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/codigo_scripts/stable-diffusion/`
- Pipeline novo: `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/codigo_scripts/comfyui/`

## Como funciona

### 1) Instalação (Arch Linux)
1. O portable do Windows vem com `python_embeded` e `.bat` — no Linux isso não serve. Criou-se um venv próprio:
   ```bash
   /usr/bin/python3.14 -m venv ~/comfyui-venv
   ~/comfyui-venv/bin/pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
   ~/comfyui-venv/bin/pip install -r requirements.txt   # do diretório do app
   ```
2. Deps extras do pipeline: `onnxruntime pandas opencv-python ultralytics requests pillow` (instaladas e verificado: onnxruntime 1.28.0, pandas 3.0.5, opencv 5.0.0.93, ultralytics 8.4.115 — todas com wheels para Python 3.14).
3. Subir: `~/comfyui.sh` (foreground) ou `nohup ~/comfyui.sh > /tmp/opencode/comfyui.log 2>&1 &` (background). Health check: `curl http://127.0.0.1:8188/system_stats`.

### 2) extra_model_paths.yaml (modelos compartilhados)
Arquivo em `<app>/extra_model_paths.yaml` (o example_extra_model_paths.yaml é o modelo):
```yaml
webui:
    base_path: /run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/webui/models/
    checkpoints: Stable-diffusion/
    loras: Lora/
    vae: VAE/
    controlnet: |
        ControlNet/
        t2i_adapter/
    upscale_models: |
        ESRGAN/
        RealESRGAN/
    embeddings: embeddings/
    clip_vision: clip-interrogator/
    vae_approx: VAE-approx/
    style_models: |
        clip-interrogator/
        interrogators/
    hypernetworks: hypernetworks/
```
O nome da chave (`webui`) é só rótulo; `base_path` + subpasta formam o caminho real. Confirmado funcionando: a lista de LoRAs validada pela API é exatamente o conteúdo de `webui/models/Lora/`.

### 3) API REST (o que o pipeline usa)
Tudo em `comfyapi.py` (port do acesso `/sdapi/v1/*` do Forge). Base: `http://127.0.0.1:8188`.

| Endpoint | Uso | Detalhe crítico |
|---|---|---|
| `POST /prompt` | enfileira grafo | body `{"prompt": grafo, "client_id": uuid}` → `{"prompt_id": ...}`. Rejeita com 400 e `node_errors` detalhando QUAIS entradas não passaram na validação |
| `GET /history/{id}` | resultado | Só retorna a entrada quando o job TERMINA (polling). Em erro de execução: `status.status_str == "error"` + `status.messages` |
| `POST /upload/image` | sobe init_images/máscaras | multipart `{"type","subfolder","overwrite"} + file` → `{"name","subfolder","type"}`. Usado no hand-fix (imagem + máscara) |
| `GET /view?filename&subfolder&type` | baixa output | `type` = `output` (default) ou `input`/`temp` |
| `GET /system_stats` | healthcheck | `devices[0].name`, `vram_total` (bytes) |
| `GET /object_info/{class}` | debug | schema dos nós (inputs, defaults, opções validáveis) |

**Lição de validação (bug real encontrado)**: a API valida nome de LoRA/checkpoint contra a lista de arquivos e exige extensão. Sintoma: `ComfyError: prompt rejeitado (400) ... value_not_in_list lora_name: 'Add_Details_v1.2' not in [...]`. Solução: `grafos.model_name()` completa `.safetensors` quando o nome não tem extensão conhecida. **Sempre passar o nome exato do arquivo.**

**Polling**: `wait_prompt` faz GET em `/history/{id}` a cada ~2s até a entrada aparecer (timeout default 900s). O endpoint NÃO bloqueia — o cliente precisa aguardar. Erros de execução de nó viram `ComfyError` (mensagens do log no `status.messages`).

**Nota**: `/ws` (websocket) existe para progresso, mas o pipeline usa polling puro — simples e suficiente.

### 4) Nós nativos usados (versão portable 2026 — `nodes.py`)
| Classe | Entradas (confirmadas) |
|---|---|
| `CheckpointLoaderSimple` | `ckpt_name` → saídas: model, clip, vae |
| `LoraLoader` | `model`, `clip`, `lora_name`, `strength_model`, `strength_clip` → model, clip |
| `CLIPTextEncode` | `clip`, `text` → conditioning |
| `EmptyLatentImage` | `width`, `height`, `batch_size` → latent |
| `KSampler` | `model`, `seed`, `steps`, `cfg`, `sampler_name`, `scheduler`, `positive`, `negative`, `latent_image`, `denoise` |
| `LatentUpscaleBy` | `samples`, `upscale_method`, `scale_by` |
| `VAEEncode` | `pixels`, `vae` |
| `VAEEncodeForInpaint` | `pixels`, `vae`, `mask`, `grow_mask_by` (inpaint full-res; máscara sobe via /upload/image e é lida com LoadImage) |
| `VAEDecode` | `samples`, `vae` |
| `LoadImage` | `image` (nome no diretório input do servidor) |
| `SaveImage` | `images`, `filename_prefix` |

Mapeamento de nomes (paridade Forge → ComfyUI): `Euler a` → `euler_ancestral`; scheduler Forge vazio → `karras` (o pipeline Forge usava Euler a com Karras no perfil; o port fixa `karras`).

### 5) Arquitetura do port (`codigo_scripts/comfyui/`)
```
comfyapi.py    — cliente HTTP da API (único arquivo que fala com o servidor)
grafos.py      — construtores de grafo: build_txt2img_graph (com LoRAs + Hires), build_img2img_graph (com máscara→VAEEncodeForInpaint), model_name()
wildcards.py   — leitura LOCAL dos wildcards do webui (mesma árvore; NUNCA copia conteúdo)
tagger.py      — WD14 local (onnxruntime, modelo SmilingWolf wd-v1-4-convnext-tagger-v2)
deteccao.py    — YOLO local (ultralytics, modelos do webui/models/adetailer) → máscara 8-bit
metadata.py    — schema de metadados idêntico ao Forge (compat com analisar-lote antigo)
gerar-lote.py  — pipeline principal (CLI) — ver playbook-comfyui-pipeline.md
```
Fluxo de dados por imagem: template → `build_prompt_params()` (prompt montado) → grafo → `POST /prompt` → polling → `GET /view` → base64 → WD14 local → salva PNG+JSON+MD5.

**Por que cada decisão (raciocínio):**
- **Client REST puro, sem websocket**: menos código, mesmos resultados; o progresso não é necessário ao pipeline.
- **WD14 local em vez de `/tagger/v1/interrogate`**: o endpoint era do Forge; o modelo é o MESMO (`wd-v1-4-convnext-tagger-v2`) e o pré-processo replica `dbimutils` (RGBA→fundo branco, RGB→BGR, make_square + smart_resize para 448). Cache em `~/.cache/comfyui_cas/wd14/` (download único do HF). Providers: CUDA se disponível, senão CPU.
- **YOLO local em vez de ADetailer**: ADetailer é extensão do Forge. O hand-fix novo faz: detecta mãos com `hand_yolov8n.pt` (ultralytics) → máscara (boxes/masks preenchidas → dilatação elíptica `pad*2+1` → GaussianBlur 5x5 sigma 3 → binariza em 127) → sobe imagem+máscara via upload → grafo img2img com `VAEEncodeForInpaint` (grow_mask_by=6) e prompt de mãos perfeitas. Os pesos `.pt` do webui (`face_yolov8n.pt`, `hand_yolov8n.pt`, etc.) são compatíveis com ultralytics.
- **Hires via `LatentUpscaleBy` (latent) em vez de `4x-UltraSharp`**: o ComfyUI nativo não tem o upscaler do Forge sem nó custom; o upscale de latent com 2º KSampler (15 steps, denoise 0.4, scale 1.5) preserva a intenção do Hires Fix (1.5x) sem modelo extra. Nome de arquivo de modelo NÃO é necessário aqui — não há `upscale_models` envolvido no latent.
- **Forge Couple → merge de prompt**: o ComfyUI nativo não entende `<c:...>` nem `|` regional. Para 2+ personagens o prompt é fundido (`common, 2girls, tags1, tags2, roupa`) — perde-se a separação regional, mantém-se o conteúdo. Para 3+ o original já era grupo sem FC (`Ngirls` + todas as tags).
- **Sem ReActor (face swap Lila)**: não existe nó nativo; o gancho ficou claro (constante `DEFAULT_FACE_REF` aponta a foto de referência). Se um dia quiser face swap, o ponto de inserção é o `build_img2img_graph` com imagem de referência ou um custom node (ex.: ReActor node).
- **`--api-url` funcional**: todas as funções do `comfyapi.py` resolvem a base em tempo de chamada (`base or DEFAULT_API_URL`) — default de função NÃO fica fixado no import (bug evitado de "mudei a variável mas o default continuou o antigo").

### 6) Paridade de parâmetros (tabela Forge → ComfyUI)
| Parâmetro | Forge (original) | ComfyUI (port) |
|---|---|---|
| Checkpoint | `reedXXXIllustrious_v150.safetensors` | idem |
| Sampler | `Euler a` | `euler_ancestral` |
| Scheduler | `""` | `karras` |
| Steps full | `max(steps, 30)` | idem |
| CFG full | 6.5 | idem |
| Preview | 8 steps, CFG 5.0, sem ADetailer/FC | idem (sem Hires, steps_override=8, cfg_override=5.0) |
| Resolução | 1024×1024 (retrato 832×1216 p/ acoes verticais solo) | idem |
| LoRAs | Add_Details_v1.2:0.6, detail_tweaker_xl:0.4, illustriousXL_stabilizer_v1.23:0.8 + `lila_v1:0.8` se Lila | idem (via nós LoraLoader) |
| Negativo | `negativo.txt` (100% das vezes) | idem |
| WD14 | `/tagger/v1/interrogate`, threshold 0.35 | local, threshold 0.35 |
| Hand-fix | img2img + ADetailer mãos (conf 0.3, denoise 0.45, pad 48, prompt de mãos) | YOLO local conf 0.3, pad 40, denoise 0.45, prompt de mãos idêntico, até 2 retries |
| ADetailer rosto/olhos | 2 tabs | NÃO portado (sem nó nativo) |
| Hires | 1.5x, 4x-UltraSharp, 15 steps, denoise 0.4 | 1.5x latent (nearest-exact), 15 steps, denoise 0.4 |
| BAD_TAGS / GOOD_TAGS / HAND_BAD_TAGS | conjuntos exatos do gerar-lote.py antigo | idênticos |
| Categorias | solo/lesbian/hetero/futanari/grupo | idem; `pos_dir_for`: lesbian→sexo/lesbian/kamasutra, hetero→sexo/hetero/kamasutra, futanari→sexo/futanari, grupo→sexo/grupo, solo→acao |
| Wildcards de personagem | personagens/<ch>/: genero, cabelo, olhos, boca, seios, bunda, pele, maquiagem, acessorios (ignora 'no ') | idem (char_tags/genero_tag) |
| Estilo/negativo | estilo.txt, negativo.txt | idem |

### 7) Metadados (schema compatível)
- Ao lado de cada PNG: `<nome>.json` (mesmos campos do Forge: gerado_em, lote, comando, seed, prompt, negative_prompt, sampler, steps, cfg_scale, hires_fix, batch_size, modelo, tags_wd14, rating_wd14, wd14_erro, hand_fix_aplicado) + `<nome>.md5` (receita de reprodução com md5 do PNG).
- Acumulado: `codigo_scripts/comfyui/log/geracoes.json` (append atômico via arquivo `.tmp` + `replace`).
- Escrita atômica dos JSONs laterais (mesmo padrão) para não corromper em crash.

## Troubleshooting (já vividos)
| Sintoma | Causa | Solução |
|---|---|---|
| `400 prompt_outputs_failed_validation ... value_not_in_list` | nome de LoRA/ckpt sem extensão | `grafos.model_name()`; ou consulte `/object_info/LoraLoader` para a lista exata |
| `ComfyError: execução do grafo falhou` | nó deu erro em runtime | ler `status.messages` do history; causa típica: modelo não encontrado no grafo |
| `MissingSchema: Invalid URL 'x.png/view'` | chamou `fetch_image_b64(nome_arquivo, ...)` esquecendo o 1º arg base | primeiro argumento é a URL base (`comfyapi.DEFAULT_API_URL`) |
| timeouts longos | polling de 2s + execução real na GPU | `wait_prompt(timeout=...)`; 600s por imagem é confortável na 3060 |
| WD14 lento no 1º uso | download do ONNX (~300MB) do HuggingFace | cache em `~/.cache/comfyui_cas/wd14/`; 1ª execução só |
| VRAM estourando em lote | 1024×1024 + Hires em sequência | a 3060 12GB aguenta 1 imagem por vez (batch_size=1); se ocorrer, reduzir steps do 2º KSampler |
| `--api-url` parece não fazer efeito | default de função fixado no import (Python) | já corrigido: defaults são `None` e resolvidos em runtime |
| ComfyUI não responde | app morto ou porta ocupada | `pgrep -af main.py`; subir com `~/comfyui.sh`; log em `/tmp/opencode/comfyui.log` |

## Ideias reutilizáveis
- **Validação via API como contrato**: usar `/object_info` para descobrir opções válidas em runtime em vez de hardcodar listas (o pipeline pode auto-completar nome de LoRA).
- **Upload de imagem + máscara para inpaint**: padrão `upload_image` → `LoadImage` → `VAEEncodeForInpaint` serve para QUALQUER edição dirigida (rosto, roupa, fundo) sem custom nodes.
- **Polling em vez de websocket**: para automação simples, polling de `/history` é mais robusto e debuggável.
- **Base URL resolvida em runtime**: padrão útil em qualquer cliente HTTP com override por CLI.
- **Pré-processo WD14 centralizado**: o bloco RGBA→BGR→make_square→smart_resize é reutilizável para qualquer modelo ONNX de visão.
- **Detecção→máscara→inpaint genérico**: `deteccao.py` aceita qualquer `.pt` da pasta adetailer (face, olhos, seios, pussyV2...) — o mesmo caminho serve para correção de rosto/olhos no futuro, sem ADetailer.

## O que NÃO se aplica
- Não é guia do Forge (ver `sd-webui/`); Forge continua vivo em `webui/` como fallback (venv Linux Python 3.10 + torch 2.3.1+cu121 funcionando).
- Não cobre custom nodes/Manager (ver `ai-tools/comfyui-manager-deep.md`) — o port é 100% nós nativos.
- Não cobre treino de LoRA nem dataset (ver `playbooks/playbook-treinar-lora.md`).
- ControlNet não foi portado (o port atual não usa pose de referência).
- Não documenta o frontend web do ComfyUI (só a API).
- O conteúdo NSFW dos wildcards/prompts NÃO é inventado pelo pipeline: tudo vem de `webui/extensions/sd-dynamic-prompts/wildcards/` (regra do projeto).
