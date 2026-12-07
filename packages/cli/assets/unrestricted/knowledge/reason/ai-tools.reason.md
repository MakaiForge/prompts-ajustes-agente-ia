# AI Tools — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Controlar a geração de imagem além do prompt textual. Prompt sozinho não controla pose, composição, identidade facial, ou estilo consistente. Quatro abordagens principais existem, cada uma com mecanismo diferente:

- **ControlNet**: Controle espacial (Canny, pose, depth) via zero_convs injetados no decoder do UNet
- **IP-Adapter**: Image prompting via projeção CLIP Vision → cross-attention tokens
- **LoRA (sd-scripts)**: Fine-tuning eficiente via decomposição low-rank dos pesos (4 variantes: LoRA, DyLoRA, LoHa, LoKr, OFT)
- **PuLID/InstantID**: Preservação de identidade via ID embedding + attention injection (contrastive alignment no PuLID, duplo condicionamento no InstantID)

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

### Inference Tools
| Ferramenta | Mecanismo | # Tokens | VRAM | Precisão |
|---|---|---|---|---|
| ControlNet | Zero_convs no decoder UNet | N/A (mapas) | +1-2GB | Espacial: alta |
| IP-Adapter | CLIP emb → cross-attention | 4-16 | +0.5GB | Estilo: média |
| InstantID | Face emb + Resampler + ControlNet KPS | 16 | +2GB | Facial: muito alta |
| PuLID | IDEncoder + zero-token contrastive | 5+ | +1.5GB | Facial+estilo: alta |

### Training Tools (sd-scripts)
| Técnica | Decomposição | Params | Qualidade | Overfit |
|---|---|---|---|---|
| LoRA | B×A (low-rank) | ~0.1% | Boa | Baixo |
| DyLoRA | Rank variável no treino | ~0.1% | Média (um treino serve vários ranks) | Muito baixo |
| LoHa | Hadamard product | ~0.3% | Alta | Médio |
| LoKr | Kronecker product | ~0.2% | Alta | Médio |
| OFT | Rotação ortogonal | ~0.15% | Muito alta (preserva direção) | Baixo |

**Ver**: `knowledge/ai-tools/sd-scripts-deep.md`, `knowledge/ai-tools/controlnet-deep.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- **Forge inference pipeline**: `ai-tools/forge-inference.md` — como as ferramentas são carregadas via ModelPatcher
- **ComfyUI execution engine**: `ai-tools/comfyui-deep.md` — execution graph com suporte a caching para ferramentas
- **sd-scripts training**: `ai-tools/sd-training-pipeline.md` — 7-stage pipeline de treino
- **AI workflows**: `ai-workflows/` — combinação prática de múltiplas ferramentas
- **Stable models**: `stable-models/` — compatibilidade de ferramentas varia por arquitetura (SD1.5 vs SDXL vs FLUX vs Anima)
- **SD WebUI**: `sd-webui/` — runtime que executa as ferramentas

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?
- **Zero convolution mal compreendida**: ControlNet começa com ZERO — se você carregar e gerar sem treinar, o resultado é IDÊNTICO ao SD base. Isso é proposital, não bug.
- **Resampler esquecido**: InstantID e IP-Adapter Plus usam Perceiver Resampler para comprimir embeddings — sem ele, tokens de imagem não cabem no cross-attention.
- **Forge vs reForge**: Forge tem `backend/` modular próprio; reForge usa `ldm_patched/` (fork ComfyUI). Checkpoints de extensão não são intercambiáveis.
- **sd-scripts strategy errada**: Cada arquitetura (SD1.5, SDXL, FLUX, Anima) TEM SUA PRÓPRIA strategy para tokenize/text encoding. Usar a errada quebra o treino silenciosamente.
- **gguf no Forge vs safetensors**: Forge carrega `.gguf` (quantizado) e `.safetensors`. GGUF economiza VRAM mas perde qualidade em detalhes finos.

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] A ferramenta é compatível com o fork/versão? (ControlNet no Forge vs A1111 vs reForge)
- [ ] Não há conflito entre ferramentas ativas? (max 2 recomendado)
- [ ] LoRA está no peso correto? (0.5-0.9, >1.0 raramente bom)
- [ ] VRAM suficiente para a combinação de ferramentas?
- [ ] Se treinando: a strategy correta está sendo usada para a arquitetura?
- [ ] Se FLUX: block swapping + CPU offload estão configurados?
- [ ] Se Anima: `flow_shift` e `compile` estão configurados?
- [ ] Se InstantID/PuLID: `insightface` (antelopev2) está instalado e funcionando?
