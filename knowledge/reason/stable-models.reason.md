# Stable Models — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Escolher o modelo base certo para o resultado desejado. Cada modelo tem um "estilo embutido" (bias), requisitos de VRAM, e compatibilidade com ferramentas. Usar o modelo errado é a causa #1 de frustração.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Modelo | Prós | Contras | Quando usar |
|---|---|---|---|
| SD1.5 (ChilloutMix, DarkSushi) | Leve (2GB), muitas LoRAs | Qualidade inferior, 512px | Testes, LoRAs específicos de 1.5 |
| SDXL (Juggernaut, RealVis) | Qualidade, 1024px, controle | 8GB+ VRAM, mais lento | Qualidade geral |
| Pony XL | Anime, vibrante, expressivo | Viés Pony, não realista | Anime, estilo ilustração |
| Illustrious XL | Foto-realista, detalhes | Modelos grandes (13GB) | Realismo máximo |
| FLUX.1 | Estado da arte, texto na imagem | Pesado, lento, só Forge | Qualidade absoluta |

**Ver**: `knowledge/stable-models/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `ai-image-gen/` — porque os modelos SÃO a base da geração
- `sd-webui/` — porque cada fork suporta modelos diferentes
- `ai-tools/` — porque LoRAs são específicos por base (SD1.5 ≠ SDXL ≠ FLUX)
- `reason/sd-webui.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Usar LoRA SD1.5 em modelo SDXL
**Sintoma**: "O LoRA não funciona / distorce a imagem"
**Causa**: LoRAs são específicos por base — não são compatíveis
**Solução**: Sempre verificar a base do LoRA antes de baixar

**Anti-padrão**: Baixar modelo sem saber o formato
**Sintoma**: "Baixei um .pt e não carrega"
**Causa**: Modelo em formato diffusers (pasta) vs checkpoint (.safetensors)
**Solução**: Preferir `.safetensors` (seguro, padrão) sobre `.pt` (legado)

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] O modelo cabe na VRAM? (SDXL mínimo 8GB, FLUX mínimo 12GB)
- [ ] O formato é .safetensors? (evitar .pt, .ckpt)
- [ ] O fork suporta o modelo? (FLUX só no Forge)
- [ ] LoRAs são da mesma base do modelo?
