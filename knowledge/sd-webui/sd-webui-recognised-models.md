# Modelos de IA Reconhecidos pelo IAS WebUI Forge

## Objetivo
Catalogar os tipos de modelos, formatos e arquitecturas reconhecidos pelo Forge WebUI para entender o ecossistema de modelos de geração de imagens com IA.

## Conceitos-chave
- **Checkpoints (.safetensors / .ckpt)**: Pesos treinados do Stable Diffusion em formato safetensors (recomendado) ou pickle (.ckpt). Contém UNet + CLIP + VAE combinados ou separados.
- **SD 1.5**: Modelo base Stable Diffusion 1.5 — 512×512, 768 dimensão latent, 860M parameters. Base para milhões de modelos fine-tuned.
- **SDXL**: Stable Diffusion XL — 1024×1024, 768+768 dual text encoders, 2.6B parameters (base) + 6.6B (refiner). Requer SDXL scheduler e resolução 1024×1024.
- **SD3/SD3.5**: Stable Diffusion 3 — MMDiT (Multimodal Diffusion Transformer) architecture. Flux architecture variant com text encoder T5-XXL + CLIP-L.
- **Flux**: Modelo da Black Forest Labs (devido do ex-SD co-autor) — rectified flow + transformer UNet em vez de U-Net tradicional. Flux.1 dev/schnell/redux variants.
- **LoRA**: Low-Rank Adaptation — pequeno file (~10-100MB) que fine-tunes especificamente um aspecto do modelo (estilo, personagem, subject). Aplicado em runtime via matrices de baixo rank.
- **LoHA**: LoRA + Hadamard Product — variante de LoRA com multiplicação Hadamard para melhor qualidade em ranks baixos.
- **LoCon**: LoRA com convolução — foca em features de convolução para melhor transferência de estilo.
- **IA3**: Infused Adapter by Inhibiting and Amplifying Inner Interactions — adaptador de três camadas sem pesos de atenção.
- **LoKr**: Krissman et al. low-rank adaptation — diferente factorization de LoRA com SVD.
- **GLORA**: Global LoRA — LoRA com rank global partilhado por todas as camadas.
- **OFT**: Orthogonal Fine-Tuning — parametrizada como transformações ortogonais para preservar estrutura do modelo base.
- **VAE**: Variational Autoencoder — modelo de codificação/decodificação de imagem. SDXL tem VAE separado (sdxl_vae.safetensors).
- **ControlNet**: Modelo de condição que fornece sinais ao UNet durante geração (canny edge, depth, pose, lineart, etc.). Models .pth/.safetensors.
- **Embedding/Textual Inversion**: Small vectors (.pt/.safetensors) no `embeddings/` que codificam new concepts no espaço CLIP.
- **Hypernetwork**: Small network whose output is injected into cross-attention layers of the UNet.
- **GGUF**: Format de modelo quantizado llama.cpp — suporta leitura/writing pelo packages_3rdparty/gguf/ do Forge. Variantes: Q2_K, Q3_K, Q4_K_M, Q4_K_S, Q5_K_M, Q6_K, Q8_K.
- **Quantização**: Redução de precisão de pesos (FP32 → FP16 → INT8 → INT4) para reduzir VRAM usage com mínimo de qualidade loss.
- **ONNX Runtime GPU**: Backend de inference ONNX em GPU para ControlNet preprocessors e insightface/mediapipe.
- **InsightFace**: Biblioteca de reconhecimento facial para deteção, alinhamento e embedding de rostos. Usado por ADetailer, ReActor.
- **MediaPipe**: Framework de ML do Google para detecção de faces, mãos, poses em tempo real. Versão fixada 0.10.13-0.10.15 no Forge por compatibilidade com protobuf 4.x.

## Como funciona
1. Checkpoints .safetensors ficam em `models/Stable-diffusion/`.
2. LoRA ficam em `models/Lora/`.
3. VAE ficam em `models/VAE/`.
4. ControlNet models ficam em `models/ControlNet/`.
5. Embeddings ficam em `embeddings/`.
6. ONNX models (ControlNet preprocessors) ficam em `models/ControlNetPreprocessor/`.
7. InsightFace models ficam em `models/insightface/`.
8. T5 text encoder fica em `models/text_encoder/`.
9. Forge detecta automaticamente o tipo de checkpoint e usa o diffusion_engine correto (sd15.py, sdxl.py, sd35.py, flux.py).
10. GGUF models são descarregados via `operations_gguf.py` usando o gguf reader/writer do packages_3rdparty.
11. Quantização 4-bit/8-bit via BitsAndBytes reduz VRAM dramatically para modelos grandes (SDXL, Flux).

## Ideias reutilizáveis para MakaiCode
- **Formato asset multi**: O Forge suporta múltiplos formatos para o mesmo propósito (LoRA variants: LoRA/LoHA/LoCon/IA3/LoKr/GLORA/OFT). MakaiCode pode adoptar padrão similar para formatos de assets alternativos.
- **Quantização**: GGUF quantização com múltiplos níveis (Q2, Q3, Q4, Q5, Q6, Q8) — MakaiCode pode adoptar compressão por níveis para assets de wallpaper.
- **Automatic model detection**: O Forge detecta automaticamente o tipo de checkpoint — MakaiCode pode detectar formatos de assets automaticamente.
- **VAE separation**: Desacoplar encoder/decoder (VAE) do modelo principal é um padrão relevante para MakaiCode (separar shader pipeline de asset loading).
- **ControlNet as conditional**: O conceito de condições externas que guiam a geração é aplicável ao MakaiCode para controlar rendering por input externo.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Modelos .safetensors/.ckpt (MakaiCode usa .tex/.json para assets).
- **NÃO se aplica**: Fine-tuning de modelos SD (MakaiCode não treina IAs).
- **NÃO se aplica**: Geração de imagens NSFW (apenas conhecimento técnico).