# PuLID — ID Customização Pura e Rápida

## Objetivo
Método de customização de identidade (ID) para geração de imagens por IA que preserva o rosto de uma pessoa de forma rápida ("lightning") usando contraste de alinhamento, com suporte tanto para SDXL quanto para FLUX.

## Conceitos-chave
- PuLID v1: método original de customização de ID via contrastive alignment
- PuLID-FLUX: versão adaptada para o modelo FLUX (suporta consumer GPUs com 12-16GB VRAM)
- PuLID-v1.1: versão atualizada com modelos melhorados
- Contrastive alignment: técnica que alinha o embedding de ID com o espaço de geração
- Pure: método "pure" significa que não altera o modelo base — é tuning-free como InstantID
- Lightning: velocidade de geração — PuLID é significativamente mais rápido que métodos anteriores
- Zero-shot: não requer treinamento adicional — usa apenas uma foto de referência
- Single image: uma única foto de referência para preservar a identidade
- Eva CLIP: text encoder de visão que extrai embeddings faciais
- ByteDance: desenvolvido pela equipe da ByteDance (Deng et al.)
- DreamO: framework unificado que combina ID, IP, Try-On e style (derivação do PuLID)
- NeurIPS 2024:PuLID aceito como paper na conferência NeurIPS 2024
- Gradio demo local: interface gráfica local para testar PuLID
- HuggingFace Spaces: demos online para testar sem instalação local
- 16GB GPU: PuLID-FLUX pode rodar em GPUs com 16GB VRAM (acessível para consumo)

## Como funciona
1. Forneça uma foto de referência da pessoa (rosto claro de preferência)
2. Extraia o ID embedding usando o modelo PuLID (baseado em EvaCLIP + contrastive projection)
3. Carregue o checkpoint FLUX ou SDXL com PuLID weights
4. Escreva o prompt descrevendo a cena desejada
5. Configure parâmetros: strength do ID (0.3-1.0), resolução, steps
6. Para PuLID-FLUX: use app_flux.py ou app_v1_1.py para inferência local
7. Gere a imagem — o rosto será consistente com a foto de referência
8. Para DreamO: use o framework unificado que combina ID + IP + Try-On + style em um pipeline
9. Combine com ControlNet para controle adicional de pose e composição
10. Execute o gradio demo local para testar sem escrever código
11. Para produção/API: use os scripts Python do PuLID diretamente

## Ideias reutilizáveis para MakaiCode
- Contrastive alignment as asset matching — MakaiCode pode usar matching alinhado para assets
- Fast/lightning as LOD preview — geração rápida de preview em baixa qualidade para UI do MakaiCode
- Single reference image as ID source — assets únicos referenciados por uma imagem base no MakaiCode
- Zero-shot as default asset behavior — assets do MakaiCode funcionam por padrão sem customização
- Eva CLIP embedding as asset fingerprint — fingerprint de assets como embeddings no MakaiCode runtime
- DreamO multi-task framework — MakaiCode pode ter framework unificado para múltiplos tipos de output
- 16GB GPU accessibility como target mínimo — MakaiCode pode ter target de hardware mínimo

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode como pipeline direto
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica à geração de texturas .tex
- Não se aplica ao training de modelos de IA como um todo (PuLID é tuning-free)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine