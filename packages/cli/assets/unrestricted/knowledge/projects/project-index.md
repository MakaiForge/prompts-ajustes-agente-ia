# Projects — MakaiCode Wallpaper Engine Knowledge Base

## OpenCode (opencode-src)
**O que é:** Base de conhecimento estruturada para o agente de IA OpenCode, com 40+ categorias de documentação técnica.

**Documentos principais:**
- `mod.ts` — lista de categorias (CATEGORIES array)
- `selector.md` — regras de seleção de docs por task
- `INDEX.md` — índice completo com descrições de cada arquivo
- `AGENTS.md` — este guia (regras para adicionar nova knowledge)

**Subcategorias relevantes:**
- `linux/` — protocolos de sistema (Wayland, X11, DRM, PipeWire)
- `runtime/` — Steam Runtime, Proton, Wine, DXVK, Mesa
- `wallpaper-engine/` — formato WE, shaders, effects, assets
- `makaicode/` — arquitetura do MakaiCode, preprocessing, playbooks
- `ai-image-gen/` — prompting, modelos, técnicas de geração
- `ai-tools/` — ComfyUI, Forge, ControlNet, InstantID, IP-Adapter
- `stable-models/` — checkpoints NSFW documentados detalhadamente
- `sd-webui/` — plugins Stable Diffusion WebUI

### Projetos Pessoais

## IAS — Stable Diffusion WebUI Forge (codigo_scripts)
**O que é:** Sistema de geração de imagens SDXL via Forge WebUI (ReForge), com wildcards + Dynamic Prompts + Forge Couple + ADetailer + ReActor. Gera personagens consistentes (Lila, Betty, etc.) em cenas solo/dupla/grupo.

**Localização:** `/run/media/cas/2a044838-905d-4ee6-9648-13f900b2a3de/codigo_scripts/stable-diffusion/`

**Documentos no knowledge base:**
- `sd-webui/index.md` — visão geral do projeto (estrutura, wildcards, ADetailer, comandos)
- `sd-webui/dupla-cfg-regional-reactor.md` — dupla de personagens sem ControlNet (Forge Couple + ReActor + refine) — **a técnica mais recente**
- `sd-webui/reactor-architecture.md` — manual interno do ReActor (arquitetura /reactor/image, face_index, inswapper, máscara, otimizações)
- `sd-webui/batch-pipeline-internals.md` — manual interno do pipeline de geração em lote (betty.sh → gerar-lote-reforge.py, 3 camadas lote/posicoes/duol, wildcards, hand-fix, receitas .md5, limitações)
- `sd-webui/treino-lora-internals.md` — manual interno do treino de LoRA (sd-scripts/kohya): fluxo real do lila_v1 (variedade → análise WD14 → montagem balanceada por cena → treino com configs reais → instalação em webui/models/Lora), como treinar nova persona (Betty) e armadilhas (caminhos absolutos quebrados, trigger/keep_tokens)
- `sd-webui/forge-couple-internals.md` — manual interno do Forge Couple (patch de atenção, máscaras H/V, tiles, limitações)
- `sd-webui/extensions/wd14-tagger/wd14-tagger-internals.md` — manual interno do WD14 Tagger (pipeline, ratings, modelos V1/V2/V3, API)
- `sd-webui/extensions/adetailer/adetailer-internals.md` — manual interno do ADetailer (detecção→máscara→inpainting, ADetailerArgs, tokens, API REST, XYZ)
- `sd-webui/extensions/dynamic-prompts/dynamic-prompts-internals.md` — manual interno do Dynamic Prompts (p.all_prompts, GeneratorBuilder, combinatorial, Magic/Jinja2, seeds, cache de wildcards)
- `sd-webui/extensions/regional-prompter/regional-prompter-internals.md` — manual interno do Regional Prompter (keywords, Matrix/Mask/Prompt, hook CrossAttention vs Latent, LoRA por região, Differential rps.py)
- `sd-webui/extensions/controlnet/controlnet-internals.md` — manual interno do ControlNet (controlnet_main_entry, UnetHook 12 camadas, escalas 0.825, forward manual do UNet, build_model_by_guess, ControlNetUnit, API REST)
- `performance/onnxruntime-model-serving.md` — manual interno do serving ONNX (providers, ModelRouter, SCRFD/ArcFace/INSwapper)
- `image-processing/opencv-numpy-optimization.md` — manual interno de otimização OpenCV+NumPy (dbimutils, alinhamento, máscaras, fusão)
- `sd-webui/build-prompt.md`, `sd-webui/wildcard-system.md`, `sd-webui/adetailer-pipeline.md`, `sd-webui/forge-couple-setup.md`, `sd-webui/estouro-cores-negativo.md`
- `ai-image-gen/forge-couple.md` — sintaxe regional (Region N:, Common Prompts)
- `ai-image-gen/modular-prompt-architecture.md` — pipeline JSON traits → wildcards → Forge Couple → ADetailer
- `ai-image-gen/adetailer-prompt-syntax.md` — `[SEP]`, multi-face, prompts por alvo
- `ai-image-gen/dynamic-prompts-wildcards.md` — wildcards DP
- `ai-image-gen/multiple-characters.md` — multi-character em geral

**Comandos chave:**
```bash
# Dupla (Lila+Betty) — sem ControlNet
python3 txt2img/duol/gerar-dupla-v2.py --personagens lila,betty --cena quarto --generate
# Lote principal
python3 txt2img/lote/gerar-lote.py --count 50 --preview 1 --category lesbian --personagens "lila,betty"
```

**APIs usadas:** `/sdapi/v1/txt2img`, `/sdapi/v1/img2img`, `/sdapi/v1/options`, `/reactor/image` (ReActor), `/tagger/v1/interrogate` (WD14).

## MakaiCode Wallpaper Engine
**Objetivo:** Renderer de wallpaper animado com Rust/wgpu, arquitetura modular 4-partes, desktop integration multi-DE.

**Localização:** `$HOME/Documentos/Makai_wallpaper_engine/`

**Documentos no knowledge base:**
- `projects/makaicode/project-index.md` — sumário deste projeto
- `runtime/` — Steam Runtime, Proton, Wine, DXVK (para executar o MakaiCode)
- `makaicode/arquitetura.md` — visão geral da arquitetura 4 módulos
- `makaicode/refatoracao.md` — padrões de refatoração aplicados
- `makaicode/shader-preprocessing.md` — pipeline GLSL→WGSL (fase 0 completa)
- `makaicode/playbook-criar-modulo.md` — como adicionar novo módulo
- `makaicode/playbook-debugging.md` — diagnóstico de bugs conhecidos
- `makaicode/playbook-shaders.md` — workflow de criação de shader

**Modelos de IA (opcional):**
- `stable-models/` — checkpoints NSFW documentados
- `ai-image-gen/` — prompting, LoRAs, técnicas de geração
- `ai-workflows/` — receitas passo-a-passo para workflows de IA

**UI Electron:**
- Interface React + tRPC na pasta `ui/` com ~214 arquivos

## Projetos de Referência (inspiração para MakaiCode Forge)

### Hydra Launcher
**Objetivo:** Launcher de jogos com cloud sync e playtime tracking (Steam Deck via Decky Loader). Inspiração principal do MakaiCode Forge.

**Documentos:**
- `projects/hydra/project-index.md` — visão geral do Hydra

### Lutris
**Objetivo:** Gerenciador de jogos open-source para Linux com suporte a múltiplos launchers e emuladores.

**Documentos:**
- `projects/lutris/project-index.md` — visão geral do Lutris

### ProtonPlus
**Objetivo:** Gerenciador moderno de ferramentas de compatibilidade (Proton, Wine, DXVK, VKD3D) para Linux. Inspirou o sistema de Proton Tools do MakaiCode Forge.

**Documentos:**
- `projects/protonplus/project-index.md` — visão geral do ProtonPlus

## MakaiCode Forge
**Objetivo:** Launcher de jogos inspirado no Lantris + Proton Plus, com arquitetura Electron + Python RPC, container runtime (MakaiCode Time) e catálogo de jogos.

**Documentos no knowledge base:**
- `projects/makai-forge/project-index.md` — sumário do MakaiCode Forge
- `projects/makai-forge/architecture.md` — arquitetura completa
- `projects/makai-forge/container-runtime.md` — MakaiCode Time container runtime
- `projects/makai-forge/steam-integration.md` — integração Steam
- `projects/makai-forge/emulators.md` — motor de emuladores
- `projects/makai-forge/installer-api.md` — API de instalação
- `projects/makai-forge/mod-deployment.md` — deploy de mods
- `projects/makai-forge/game-launching.md` — fluxo de lançamento
- `projects/makai-forge/site-themes.md` — sistema de temas (site2, .makaitheme)