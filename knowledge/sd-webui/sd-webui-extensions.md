# Stable Diffusion WebUI Forge — Extensões e Plugins

## Objetivo
Catalogar todas as extensões (builtin e third-party) disponíveis no IAS WebUI Forge, documentando suas funções, dependências e padrões de integração para entender como plugins estendem plataformas de geração de imagens com IA.

## Conceitos-chave
- **Extension system**: Cada extensão é um Python package em `extensions/` (third-party) ou `extensions-builtin/` (incluídas). O WebUI detecta e carrega automaticamente módulos com classe que herda `modules.scripts.Script`.
- **Script callbacks**: `ui()` (cria componentes Gradio), `process()` (antes da geração), `before_process_batch()`, `postprocess_batch()`, `postprocess()` (depois da geração).
- **Forge Spaces (HF Spaces)**: Micro-aplicações HuggingFace Spaces integradas como extensões — Florence-2, BiRefNet, iCLight, Sapiens, Animagine, GeoWizard, etc. Cada space é um `forge_app.py` + `space_meta.json`.
- **Preprocessors/Annotators**: Módulos que transformam imagens de entrada em representações de controle (canny edge, depth, pose, lineart, normal maps, etc.) usados pelo ControlNet e outras extensões.
- **ControlNet Forge**: Controlo condicional de difusão via imagens de referência (100+ preprocessors, union models, Tile, Depth Anything V2, PuLID).
- **ADetailer**: Detecção YOLO de rostos/mãos/pessoas com inpainting automático por região.
- **ReActor SFW**: Face swap com filtro SFW, usa InsightFace + ONNX Runtime para detecção e alinhamento facial.
- **Dynamic Prompts**: Geração combinatória de prompts com wildcards, templates Jinja2, magic prompts via IA, attention grabber.
- **Forge Couple**: Condicionamento por regiões — aplica prompts diferentes a diferentes áreas da imagem sem bleach de cores.
- **LCM Sampler**: Latent Consistency Model — gera imagens em 2-8 passos ao invés de 20-50, usando LCM-LoRAs ou sd-turbo checkpoints.
- **Forge Legacy Preprocessors**: Converte preprocessors do A1111 original para formato Forge (OpenCV, Detectron2/mmcv, MediaPipe, Mediapipe Face).
- **LoRA network types**: packages_3rdparty contém implementações de LoRA, LoHA, LoCon, IA3, LoKr, GLORA, Norm e OFT (Redux, HoRA, etc.).
- **GGUF format**: Leitor/escritor de modelos GGUF (formato quantizado llama.cpp) com quantização Q4_0, Q4_1, Q5_0, Q5_1, Q8_0, Q2_K, Q3_K, Q4_K_M, Q5_K_M, Q6_K, Q8_K.
- **Regional Prompter**: Divide imagem em regiões (grid vertical/horizontal/2D/mask) e aplica prompts diferentes por região no latent ou attention space.
- **Soft Inpainting**: Inpainting com blend suave entre região mascarada e original, controlável por poder de erosão/dilatação da máscara e threshold de diferença.

## Como funciona
1. `modules.scripts.scripts_txt2img()` e `scripts_img2img()` carregam todas as extensões ao startup.
2. Cada extensão regista `Script` class com `title()`, `ui()`, `process()`, `postprocess()`.
3. UI carrega scripts como Gradio components na aba correspondente.
4. Na geração, `scripts.process()` é chamado antes do pipeline de diffusion.
5. `scripts.postprocess_batch()` é chamado após cada batch, permitindo manipular imagens geradas.
6. Forge Spaces são carregados como sub-applications FastAPI com rota `/spaces/{space_name}`.
7. HF Spaces baixam/cacheiam modelos automaticamente em `models/` sub-diretories.
8. Extensões com `requirements.txt` têm dependências instaladas automaticamente pelo instalador.

## Ideias reutilizáveis para MakaiCode
- **Plugin callback system**: O padrão `ui/process/postprocess` pode ser adaptado para stages do pipeline MakaiCode (load → process → postprocess → output).
- **HF Spaces as micro-services**: Forge usa Spaces como módulos externos — MakaiCode pode usar um similar para plugins opcionais como AI upscaling e face detection.
- **Preprocessor architecture**: A separação preprocessors→models é um padrão que MakaiCode pode adoptar para effects/shaders modulares.
- **LoRA network collection**: O `packages_3rdparty/webui_lora_collection/` mostra como implementar múltiplos formatos de rede (LoRA, LoHA, LoCon, IA3) com uma API unificada — relevante para MakaiCode se suportar múltiplos formatos de assets.
- **GGUF quantized format**: A leitura de GGUF com quantização pode inspirar formatos de compression para assets MakaiCode.
- **Soft Inpainting blending**: O algoritmo de soft inpainting (erosão, dilatação, threshold) pode ser adaptado para blend de layers no MakaiCode renderer.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Todo o conteúdo NSFW (modelos pornworksAnimeDesireNSFW, etc.) — usar apenas conhecimento técnico.
- **NÃO se aplica**: Modelos checkpoint .safetensors (MakaiCode usa .tex e .json para assets, não modelos de difusão).
- **NÃO se aplica**: Gradio UI framework (MakaiCode usa Electron/React).
- **NÃO se aplica**: FastAPI REST API (MakaiCode usa tRPC para IPC).
- **NÃO se aplica**: HF Spaces (infraestrutura cloud, não relevante para ambiente desktop MakaiCode).
- **NÃO se aplica**: WebUI interface de geração de imagens (MakaiCode é engine de wallpapers).