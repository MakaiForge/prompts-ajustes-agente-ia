# SD WebUI — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Executar Stable Diffusion localmente com interface web, suporte a múltiplos modelos, extensões, e controle de qualidade de imagem. O ecossistema é fragmentado (A1111, Forge, ComfyUI) e cada fork tem prós e contras.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| A1111 (original) | Mais extensões, comunidade maior | Mais pesado, mais lento | Usuário geral, compatibilidade máxima |
| Forge (fork) | Mais rápido, menos VRAM, SD3/FLUX | Menos extensões | Performance, modelos modernos |
| ComfyUI | Nós visuais, pipelines complexos | Curva de aprendizado, sem UI tradicional | Workflows avançados, automação |
| SD Next | UI moderna, integrado | Menos suporte da comunidade | Alternativa ao A1111 |

**Ver**: `knowledge/sd-webui/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `ai-image-gen/` — porque SD WebUI é o runtime para os modelos
- `ai-tools/` — porque extensões (ControlNet, IP-Adapter) são ferramentas
- `stable-models/` — porque cada modelo tem requerimentos diferentes
- `python/venv.md` — porque SD WebUI usa venv com CUDA wheels
- `reason/ai-image-gen.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Usar o fork errado para o modelo
**Sintoma**: "FLUX não roda no A1111"
**Causa**: Forge é necessário para modelos modernos (SD3, FLUX)
**Solução**: Usar Forge para SDXL/FLUX/SD3, A1111 apenas para SD1.5

**Anti-padrão**: Misturar versões de PyTorch/CUDA
**Sintoma**: "RuntimeError: CUDA version mismatch"
**Causa**: PyTorch compilado para CUDA 12.1 mas driver é 11.8
**Solução**: Verificar `nvidia-smi` + `torch.version.cuda` antes de instalar

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `python -c "import torch; print(torch.cuda.is_available())"` retorna True?
- [ ] O fork correto está sendo usado para o modelo alvo?
- [ ] Extensões são compatíveis com o fork?
- [ ] `--medvram` ou `--lowvram` ativado se VRAM < 8GB?
