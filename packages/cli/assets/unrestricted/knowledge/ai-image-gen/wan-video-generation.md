# Como Instalar e Usar o Wan 2.1 (Geração de Vídeos Hentai)

## Objetivo
Guia de instalação e otimização do Wan 2.1 para geração de vídeos NSFW com ComfyUI, incluindo setup com GPU de 24GB VRAM, configurações de resolução 720p, e todas as otimizações disponíveis (fp16_fast, TeaCache, TorchCompile, AdaptiveGuidance, Sage Attention).

## Conceitos-chave
- Wan 2.1: modelo de vídeo da Alibaba, disponível nas variantes T2V (texto→vídeo) e I2V (imagem→vídeo)
- ComfyUI: interface node-based recomendada para Wan 2.1
- Wrapper do Kijai: implementação alternativa com recursos extras (flowedit, vid2vid)
- Comfy Nativo: versão nativa que suporta modelos GGUF e TorchCompile em GPUs 30XX
- FP8/Q8: quantização que reduz VRAM necessária mas também reduz qualidade
- TeaCache: aceleração que cacheia intermediate results para reduzir tempo de inferência
- AdaptiveGuidance: método que acelera gerações à custa de qualidade (exclusivo do Comfy Nativo)
- Sage Attention: otimização de atenção que acelera gerações em GPUs 30XX/40XX/50XX
- Virtual VRAM: configuração de swap de blocos para GPUs com menos de 24GB VRAM
- Resoluções suportadas: 480p (480×832, 832×480) e 720p (720×1280, 1280×720)
- fps 16/32: frame rate de saída; interpolação dupla o fps para 32
- Hires upscaling em vídeo: conceito de aumentar resolução durante a geração de vídeo

## Como funciona
1. Instale ComfyUI Portable e ComfyUI Manager
2. Instale CUDA 12.6 e pytorch nightly 2.7.0.dev20250306+cu126
3. Configure run_nvidia_gpu.bat com flags --use-sage-attention --fast
4. Baixe os modelos Wan 2.1 (I2V 480p, I2V 720p, T2V 14B) e codificadores de texto
5. Instale ComfyUI-GGUF extension para modelos quantizados
6. Configure resolução: mantenha uma dimensão fixa (480 ou 720), escale a outra para baixo
7. Ative otimizações: fp16_fast (remove --fast para desativar), TeaCache (bypass para desativar), Sage Attention, AdaptiveGuidance
8. Para 720p: use modelo I2V 720P, ajuste virtual_vram_gb ou block swaps, defina TeaCache threshold 0.2
9. Execute geração e verifique saída bruta (16fps) e interpolada (32fps)
10. Para GPUs < 24GB: use modelos Q8 ou inferiores, aceite queda de qualidade

## Ideias reutilizáveis para MakaiCode
- Video generation pipeline como padrão de output — MakaiCode poderia ter modo de output em vídeo
- Frame interpolation concept — similar ao interpolation de frames para preview de animações no MakaiCode
- Virtual VRAM / block swap como gestão de memória de assets — aplicável ao gerenciamento de texture pools no MakaiCode
- Multi-resolution support pattern — MakaiCode pode ter pipeline de preview em baixa resolução + output em alta
- Optimization toggle system (fp16_fast, TeaCache, Sage) — modelo para configurações de quality/performance no MakaiCode renderer
- Quantized models (Q8/Q6/Q5/Q4) like LOD (Level of Detail) system for 3D rendering

## O que NÃO se aplica
- Não se aplica ao sistema de efeitos atuais do MakaiCode (render pass, FBO pool)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica às ferramentas de prompting de imagem estática
- Não se aplica à conversão de texturas .tex