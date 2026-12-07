# Playbook: Workflow ComfyUI Básico

## Objetivo
Criar um workflow funcional no ComfyUI do zero — desde a conexão dos nós até a geração da primeira imagem.

## Pré-requisitos
- ComfyUI instalado e rodando (`python main.py`)
- Modelo checkpoint baixado em `models/checkpoints/`
- Conhecimento básico de Stable Diffusion

## Passo 1: Workflow Mínimo (txt2img)

### Nós Necessários
| Nó | Função | Conexões |
|---|---|---|
| **CheckpointLoaderSimple** | Carrega o modelo | Saídas: model, clip, vae |
| **CLIPTextEncode** | Codifica prompt positivo | Entrada: clip → Saída: conditioning |
| **CLIPTextEncode** | Codifica prompt negativo | Entrada: clip → Saída: conditioning |
| **EmptyLatentImage** | Cria latent vazio | Saída: latent (width, height configuráveis) |
| **KSampler** | Amostragem denoising | Entradas: model, positive, negative, latent |
| **VAEDecode** | Decodifica latent para imagem | Entrada: vae + latent |
| **SaveImage** | Salva imagem em disco | Entrada: image (qualquer nó que gere imagem) |

### Fluxo de Conexão
```
CheckpointLoaderSimple [model] → KSampler [model]
CheckpointLoaderSimple [clip] → CLIPTextEncode [clip] (ambos)
CheckpointLoaderSimple [vae] → VAEDecode [vae]
CLIPTextEncode (+) → KSampler [positive]
CLIPTextEncode (-) → KSampler [negative]
EmptyLatentImage → KSampler [latent_image]
KSampler → VAEDecode [samples]
VAEDecode → SaveImage [images]
```

### Configuração Recomendada (KSampler)
| Parâmetro | SDXL | FLUX | SD1.5 |
|---|---|---|---|
| steps | 20-30 | 4 (Schnell) / 28 (Dev) | 20-30 |
| cfg | 5-7 | 1 (embutido no modelo) | 7-10 |
| sampler_name | euler / dpmpp_2m | euler | euler_a / dpmpp_2m |
| scheduler | normal | simple / karras | normal / karras |
| denoise | 1 (txt2img) / 0.5-0.7 (img2img) | 1 | 1 |

## Passo 2: Adicionar LoRA

### Nós
- **LoRALoader** (model + clip → patched model + patched clip + lora_name)
- Ou use **CheckpointLoaderSimple** → **LoRALoaderModelOnly** (só model)

### Conexão
```
CheckpointLoaderSimple [model] → LoRALoader [model]
LoRALoader [patched model] → KSampler [model]
CheckpointLoaderSimple [clip] → LoRALoader [clip]
LoRALoader [patched clip] → CLIPTextEncode [clip]
```

### Configuração
- **strength_model**: 0.5-0.9 (peso da LoRA no model)
- **strength_clip**: 0.5-0.9 (peso da LoRA no CLIP)
- **lora_name**: nome do arquivo `.safetensors` em `models/loras/`

## Passo 3: Adicionar ControlNet

### Nós
- **ControlNetLoader** (carrega modelo ControlNet)
- **ControlNetApply** (aplica controle ao conditioning)
- **Load Image** (carrega imagem de controle)
- **Canny Edge Preprocessor** (opcional: detector)

### Conexão
```
Load Image → CannyEdge → ControlNetApply [control]
CLIPTextEncode (+) → ControlNetApply [conditioning]
ControlNetLoader → ControlNetApply [control_net]
ControlNetApply → KSampler [positive]
```

## Passo 4: Hires Fix (Upscale)

### Nós
- **LatentUpscale** (upscale o latent antes de samplear de novo)
- **KSampler** (segundo passo com denoise < 1)

### Fluxo
```
Primeiro KSampler → LatentUpscale → Segundo KSampler (denoise=0.5) → VAEDecode
```

## Passo 5: Salvar e Compartilhar Workflow
- **Salvar**: `Ctrl+S` → salva como `.json`
- **Carregar**: Arrastar `.json` para dentro da janela do ComfyUI
- **Compartilhar**: O `.json` contém todas as conexões (mas não os modelos)

## Dicas
- **Clique direito em nó vazio**: Adiciona nó rapidamente
- **Duplo clique**: Abre search de nós
- **Ctrl+Enter**: Executa workflow
- **Preview**: Nó PreviewImage mostra sem salvar
- **Quebra de nó**: Se um nó ficar vermelho, verifique as conexões e tipos
