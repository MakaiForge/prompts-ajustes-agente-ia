# Checklist: Pré-Geração

## Modelo e Base
- [ ] Modelo correto carregado (SD1.5 vs SDXL vs FLUX?)
- [ ] VAE correto para o modelo (sdxl_vae para SDXL, none para FLUX)
- [ ] GPU Weights (Forge): VRAM reservada para pesos não está consumindo toda a memória
- [ ] Swap Method: Queue (recomendado) vs Instant

## Prompt
- [ ] Positive prompt estruturado: (qualidade) + (sujeito) + (ação) + (ambiente) + (iluminação) + (estilo)
- [ ] Negative prompt preenchido (crítico para SD1.5)
- [ ] Trigger word presente (se usando LoRA)
- [ ] LoRA no formato correto: `<lora:nome:peso>` no A1111, nó separado no ComfyUI

## Resolução
- [ ] Resolução compatível com o modelo base (SD1.5: 512x512, SDXL: 1024x1024, FLUX: 1024x1024)
- [ ] Aspect ratio não extremo (evite 1:3 ou 3:1 — degrade qualidade)
- [ ] Hires Fix ativado para resolução final (se resol > base)

## Sampling
- [ ] Steps adequados (20-30 SDXL, 4 FLUX Schnell, 28 FLUX Dev)
- [ ] CFG scale na faixa ideal (5-7 SDXL, 1-3.5 FLUX, 7-10 SD1.5)
- [ ] Sampler compatível (euler/dpmpp para SDXL, euler para FLUX)
- [ ] Seed: -1 para aleatório, fixa para debug
- [ ] Denoising strength (img2img): 0.5-0.7 para pequenas mudanças, 0.7-0.9 para grandes mudanças

## Ferramentas (ControlNet, IP-Adapter, etc.)
- [ ] No máximo 2 ferramentas ativas simultaneamente
- [ ] ControlNet module correto para o modelo (canny, openpose, depth, etc.)
- [ ] ControlNet model compatível com o modelo base (SD1.5 ≠ SDXL ≠ FLUX)
- [ ] ControlNet weight: 0.5-1.0 (muito alto sufoca o modelo)
- [ ] IP-Adapter scale: 0.5-0.8 (muito alto cola a imagem de referência)
- [ ] ADetailer ativado para rosto (se aplicável)
- [ ] ADetailer model correto para o estilo (anime vs realista)

## Performance
- [ ] Batch size 1 (para testar), aumentar depois
- [ ] Tiled VAE ativado (se VRAM baixa)
- [ ] xformers/sdp attention ativado
- [ ] Upscaler: 4x_NMKD-Superscale (realista) / 4x-AnimeSharp (anime)

## Pós-Geração
- [ ] Resultado tem a qualidade esperada
- [ ] Personagem consistente (se usando LoRA)
- [ ] Mãos/pés sem deformações
- [ ] Olhos simétricos, boca no lugar
- [ ] Sem artefatos de compressão ou doubling
