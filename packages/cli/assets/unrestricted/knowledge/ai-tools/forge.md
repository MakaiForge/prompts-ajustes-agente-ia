# Stable Diffusion WebUI Forge

## Objetivo
Interface web Gradio (sucessor do Automatic1111) para geração de imagens com Stable Diffusion, com suporte nativo a SDXL, Flux e melhorias de performance e gerenciamento de GPU.

## Conceitos-chave
- Forge: continuação do Automatic1111 focada em SDXL e Flux
- Gradio UI: interface web baseada em Gradio, similar ao Automatic1111
- One-click install: pacote de instalação que inclui git, Python e CUDA
- GPU Weight slider: controle de quanto da VRAM cada modelo ocupa na GPU
- Nf4 quantization: formato de quantização 4-bit para reduzir uso de VRAM
- GGUF models: formato de modelo quantizado que permite rodar FLUX/SDXL em GPUs com pouca VRAM
- Queue/Async Swap: sistema de fila e troca assíncrona de modelos para gerar sem pausas
- Extensions compatibles: quase todas as extensões do Automatic1111 funcionam no Forge
- Low VRAM mode: modo otimizado para GPUs com 8-12GB VRAM
- Built-in extensions: ControlNet, IP-Adapter, InstantID já integrados nativamente
- SDXL/Flux native: suporta ambos os formatos sem configuração extra

## Como funciona
1. Baixe o one-click package (CUDA 12.1 + Pytorch 2.3.1 recomendado)
2. Descomprima e execute `run.bat` (Windows) ou `run.sh` (Linux)
3. A interface Gradio abre no browser (geralmente `http://localhost:7860`)
4. Selecione o checkpoint SDXL ou Flux na aba principal
5. Digite o prompt positivo e negativo
6. Configure parâmetros: steps (20-50), CFG (5-8 para SDXL), resolução, seed
7. Use GPU Weight slider para controlar uso de VRAM (reduzir se estourar)
8. Ative Queue/Async Swap para gerar múltiplas imagens sem carregar modelo repetidamente
9. Use abaimg2img para variações de imagens existentes
10. Use aba inpaint para edições localizadas
11. Extensões: instale via UI (Settings → Extensions) ou clone em `extensions/`
12. Para GGUF models: suporte nativo — selecione model GGUF e ajuste VRAM budget
13. Para LoRA: clique em LoRA na barra lateral e selecione o arquivo `.safetensor`

## Ideias reutilizáveis para MakaiCode
- GPU Weight slider as render quality budget — conceito similar a budget de qualidade no MakaiCode renderer
- Nf4/GGUF quantization as LOD system — níveis de detalhe baseados em precisão numérica
- Queue/Async Swap as render queue — sistema de fila de renderização aplicável ao MakaiCode
- Built-in extensions as integrated modules — extensões nativas como módulos opcionais no MakaiCode
- Gradio UI as web interface model — MakaiCode poderia ter interface web similar
- SDXL/Flux dual support como multi-backend — MakaiCode pode suportar múltiplos backends de renderização

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine
- Não se aplica aos scripts de training de sd-scripts
- Não se aplica aos sistemas ControlNet/InstantID/IP-Adapter como ferramentas independentes