# FLUX Local Setup Tutorial

## Objetivo
Guia para rodar o modelo FLUX localmente na sua máquina, desde a instalação dos pré-requisitos até a geração de imagens, incluindo instruções para GPUs com diferentes quantidades de VRAM.

## Conceitos-chave
- FLUX.1 Dev: versão aberta do modelo FLUX da Black Forest Labs
- FLUX.1 Pro: versão comercial/licenciada do FLUX
- ComfyUI: interface node-based para rodar FLUX localmente
- GGUF: formato de modelo quantizado que permite rodar FLUX em GPUs com pouca VRAM
- CUDA 12: versão do CUDA necessária para o pytorch que suporta FLUX
- PyTorch nightly: a versão nightly atual do pytorch pode ser necessária para compatibilidade
- GGUF nodes: nós do ComfyUI que carregam modelos quantizados GGUF diretamente
- VRAM requirements: FLUX 1.1 Pro BF16 precisa de ~24GB VRAM; GGUF Q5/Q6/Q8 reduzem os requisitos
- T5-XXL: encoder de texto do FLUX, pode ser carregado em CPU para economizar VRAM da GPU
- CLIP-L: segundo encoder de texto do FLUX
- fp8 inference: inferência em 8-bit que reduz requisitos de VRAM e aumenta velocidade
- Automatic1111 vs ComfyUI: ComfyUI é recomendado para FLUX por melhor suporte e flexibilidade

## Como funciona
1. Requisitos de hardware: GPU NVIDIA com mínimo 12GB VRAM (para GGUF Q5/Q8), idealmente 24GB para modelo BF16 completo
2. Instale CUDA 12.6 e pytorch compatível
3. Instale ComfyUI Portable ou ComfyUI via pip
4. Instale ComfyUI Manager para gerenciar extensões e nodes
5. Instale ComfyUI-GGUF extension para suporte a modelos quantizados
6. Para FLUX em GPU 12GB-16GB: use ComfyUI nativo com GGUF Q5_K_M (menos VRAM, boa qualidade)
7. Para FLUX em GPU 8GB: use GGUF Q4_K_M ou Q4_K_S (menor qualidade, mais rápida)
8. Para FLUX em CPU: use GGUF Q4_K_M com carregamento do T5 em CPU e CLIP em GPU
9. Baixe o checkpoint FLUX (flux1-dev ou flux1-pro) e coloque na pasta de modelos do ComfyUI
10. Baixe os text encoders (T5-XXL e CLIP-L) e posicione nas pastas corretas
11. Configure o fluxo de nós no ComfyUI
12. Para FP8 inference: instale a extensão que suporta FP8 e configure os nós apropriados
13. Para gerar imagens: crie o workflow no ComfyUI e execute
14. Salve as imagens geradas na pasta de output configurada

## Ideias reutilizáveis para MakaiCode
- GGUF quantized models as LOD system — níveis de qualidade por quantização similar a LOD em 3D rendering
- T5-XXL on CPU + CLIP on GPU as split pipeline — conceito de split de pipeline entre CPU/GPU no MakaiCode renderer
- VRAM budgeting como system requirement — MakaiCode pode ter configuração de VRAM budget para qualidade/performance
- fp8 inference as half-precision rendering — conceito de precisão reduzida para performance no MakaiCode
- Automatic1111 vs ComfyUI as backend choice — MakaiCode pode ter backend de renderização alternativo
- Node-based workflow como composição de efeitos — nó nodes como pipeline de efeitos no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica às ferramentas de prompting (prompts, negative prompts, LoRAs)