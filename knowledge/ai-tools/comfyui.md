# ComfyUI

## Objetivo
Interface e backend node-based para geração de imagens por IA, suportando Stable Diffusion, Flux, SDXL e extensões. É o sistema mais atualizado e flexível para rodar modelos localmente.

## Conceitos-chave
- Node-based: interface visual onde cada operação é um nó conectado por cabos (workflow)
- ComfyUI backend: roda standalone ou como API server para automação via código
- Custom nodes: extensões que adicionam funcionalidades (filtros, modelos, post-processamento)
- Workflows: fluxos de trabalho salvos como JSON que definem a pipeline de geração
- ComfyUI Manager: extensão que facilita instalar custom nodes e workflows
- api_server: módulo dentro do ComfyUI para API REST (integração com código Python)
- Models directory: `models/` contém checkpoints, LoRAs, ControlNet, VAE, CLIP, etc.
- GPU VRAM management: ComfyUI gerencia memória de GPU automaticamente, com modo low-VRAM
- Flash attention: otimização de atenção para GPUs compatíveis (A100, RTX 30xx+)
- SDXL, Flux, SD 1.5: todos suportados nativamente com seus respectivos loaders

## Como funciona
1. Instale ComfyUI Portable (recomendado para iniciantes) ou via pip
2. Baixe os modelos (checkpoint SDXL/Flux, LoRAs, VAE) e coloque em `models/`
3. Inicie o ComfyUI com `python main.py` (servidor web na porta 8188)
4. Abra o browser em `http://localhost:8188`
5. Arraste nós do lado esquerdo para criar o workflow: Load Checkpoint → KSampler → Save Image
6. Configure parâmetros nos nós: prompt, negative prompt, steps, CFG, seed, resolution
7. Execute clicando no botão Play (▶)
8. Salve workflows como `.json` para reutilizar posteriormente
9. Para automação via API: use `python main.py --api` e envie requisições JSON para `http://localhost:8188/api/prompt`
10. Para instalar custom nodes: use ComfyUI Manager → Manager → Install Custom Nodes

## Ideias reutilizáveis para MakaiCode
- Node-based pipeline as modular renderer — ideia de pipeline visual pode inspirar o editor de efeitos do MakaiCode
- Workflow as JSON config — MakaiCode pode ter pipelines de renderização definidos em JSON similar a workflows
- API server for automation — modelo para MakaiCode ter uma API REST para controle do renderer
- GPU memory management patterns — gerenciamento de VRAM do ComfyUI aplicável ao MakaiCode renderer
- Custom nodes as plugins — sistema de extensões similar ao plugin system do MakaiCode
- Checkpoint/LORA loading as asset loading — similar ao carregamento de assets do MakaiCode runtime

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à lógica de efeitos do MakaiCode
- Não se aplica ao training de modelos LoRA (para isso use sd-scripts)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine