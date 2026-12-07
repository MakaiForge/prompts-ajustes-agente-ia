# Como Executar Stable Diffusion na CPU

## Objetivo
Guia para rodar Stable Diffusion localmente em CPU (sem GPU dedicada), usando OpenVINO, com instruções de instalação, configuração e geração de imagens NSFW.

## Conceitos-chave
- OpenVINO: framework de inferência da Intel otimizado para CPUs, capaz de rodar modelos SD com boa velocidade
- Miniconda: ambiente Python que simplifica instalação de dependências sem conflito com o sistema
- RealESRGAN: upscaler open-source para aumentar resolução de imagens geradas
- Img2Img: técnica de gerar variantes de uma imagem existente usando o modelo
- Hires Fix: upscaling durante a geração para maior resolução sem perda de qualidade
- Steps (35-55): iterações de denoising; mais steps = maior qualidade até o ponto de retornos decrescentes
- Seed: valor que determina a geração; mesma seed + mesmos parâmetros = mesma imagem
- Queue: fila de prompts para gerar sequencialmente sem intervenção manual

## Como funciona
1. Instale Git e Miniconda 3 (todos os usuários)
2. Clone o repositório `stable_diffusion.openvino` do bes-dev
3. Configure ambiente conda: `conda create --name vin python=3.9 pip` → `conda activate vin`
4. Instale dependências: `pip install -r requirements.txt` + `pip install Pillow pyyaml sv-ttk`
5. Baixe os scripts pyGUI e extraia na pasta principal do projeto
6. Baixe o upscaler RealESRGAN e coloque na pasta do projeto
7. Execute `python pygui.py` para abrir a interface gráfica
8. Na primeira vez, configure na GUI: vincule RealESRGAN, demo.py e Python.exe
9. Use a Queue para adicionar prompts, ajustar steps (35-55), seed, resolução e upscaler
10. Saída pode ser salva em pasta customizada ou em `/appdata/local/tmp`

## Ideias reutilizáveis para MakaiCode
- CPU-only inference como fallback para ambientes sem GPU — aplicável ao MakaiCode quando GPU não disponível
- Script de configuração automática (como a GUI do pygui) para simplificar setup do MakaiCode
- Queue de prompts para processamento em lote — similar ao batch processing de assets do MakaiCode
- Hires Fix como etapa de upscaling integrada ao pipeline de geração — conceito útil no MakaiCode para préviz rápida
- Seed para reprodutibilidade de outputs — essencial para testes automatizados no MakaiCode

## O que NÃO se aplica
- Não se aplica à implementação do renderer wgpu do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao treinamento de modelos ou fine-tuning de IA
- Não se aplica à geração de vídeos (Wan/Hunyuan/Stable Diffusion Animation)