# AI Image Gen — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Gerar imagens por IA que atendem a uma descrição (prompt) com qualidade, consistência e controle. O pipeline completo envolve: texto → tokenização → text encoding (CLIP/T5) → conditioning → denoising loop (UNet/DiT) → VAE decode → imagem final. Cada etapa oferece pontos de controle.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

### Arquiteturas de Modelo
| Arquitetura | Mecanismo | Text Encoder | Tokens | Qualidade | VRAM | Inferência |
|---|---|---|---|---|---|---|
| SD1.5 | UNet (Conv2D + Attention) | CLIP-L | 77 | Boa | 4-6GB | 20-50 steps |
| SDXL | UNet maior (3x params) | CLIP-L + CLIP-bigG | 77+77 | Alta | 8-10GB | 20-50 steps |
| FLUX | DiT (Transformer) | CLIP-L + T5-XXL | 512 | Estado da arte | 12-24GB | 4-28 steps |
| Anima | DiT NVIDIA | Qwen3 0.6B + T5 | 512 | Especializada | 16-24GB | 50 steps |

### Plataformas de Execução
| Plataforma | Prós | Contras | Quando usar |
|---|---|---|---|
| Forge WebUI | UI completa, extensões, ControlNet nativo | Mais pesado que ComfyUI | Inferência interativa |
| ComfyUI | Grafo flexível, cache inteligente, máxima performance | Curva de aprendizado alta | Workflows complexos, produção |
| sd-scripts (gen_img) | Scriptável, headless, pipeline completo | Sem UI, requer Python | Automação, batch processing |

### Técnicas de Treino
| Técnica | O que treina | Tamanho output | VRAM | Tempo |
|---|---|---|---|---|
| Fine-tuning | UNet inteiro | 2-7GB | 16-24GB | Horas-dias |
| DreamBooth | UNet + class images | 2-7GB | 16-24GB | Horas |
| LoRA | Adaptadores low-rank (~0.1%) | ~100MB | 8-12GB | Minutos-horas |
| Textual Inversion | Embeddings only | ~50KB | 6-8GB | Minutos |

**Ver**: `knowledge/ai-tools/sd-training-pipeline.md`, `knowledge/ai-tools/sd-scripts-deep.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- **ComfyUI execution**: `ai-tools/comfyui-deep.md` — modelo de execução com caching e subgraph expansion
- **Forge inference**: `ai-tools/forge-inference.md` — pipeline txt2img, model patching, sampler system
- **ControlNet/IP-Adapter/PuLID**: `ai-tools/controlnet-deep.md` — 4 técnicas de condicionamento visual
- **sd-webui**: `sd-webui/` — runtime Forge, extensões, scripts
- **AI workflows**: `ai-workflows/` — combinação de técnicas para resultados específicos
- **Stable models**: `stable-models/` — características de cada checkpoint

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?
- **Prompt curto**: "1girl, cute" não funciona — SD precisa de contexto estruturado: qualidade, sujeito, ação, ambiente, iluminação, estilo
- **Pipeline errado para a arquitetura**: Não use epsilon prediction scheduler com modelo FLUX (FLUX usa rectified flow/velocity prediction)
- **Cache de latentes ignorado**: Treino sem cache de VAE latentes gasta ~30% mais VRAM sem ganho de qualidade
- **Block-wise LR ignorado**: SDXL tem 23 blocos no UNet — usar mesma LR para todos sub-otimiza o treino
- **Flow shift no Anima**: Anima usa `discrete_flow_shift` no scheduler — sem ele, amostras saem com baixa qualidade
- **GPU Weights slider no Forge**: Reservar VRAM demais para pesos (deixa pouco para computação) causa OOM em resoluções altas

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] O modelo base é adequado para o estilo desejado? (SDXL para realismo, Illustrious para anime)
- [ ] Negative prompt está preenchido? (essential para SD1.5, menos crítico para FLUX)
- [ ] CFG scale entre 4-10? (fora disso perde qualidade na maioria dos modelos)
- [ ] O scheduler correto para a arquitetura? (DDPM para epsilon, FlowMatchEuler para velocity)
- [ ] VRAM suficiente para resolução + batch size + ferramentas ativas?
- [ ] Se treinando: dataset tem variedade suficiente? (mínimo 20-50 imagens para LoRA, 100+ para fine-tune)
- [ ] Se FLUX: guidance embed ativado? (FLUX usa guidance como condição no modelo, não como CFG pós-hoc)
