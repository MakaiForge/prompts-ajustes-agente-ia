# Negative Prompt Guide — Pesquisa sobre Prompts Negativos de Qualidade

## Resumo da Pesquisa
Diversas fontes foram consultadas (Promptsera, GensGPT, ZSky AI, Stable Diffusion Art, neodrop.ai, The Right GPT, Apatero, Stable Diffusion Tutorials). O consenso é claro:

## Fonte Principal Recomendada (SDXL)
Para SDXL, NÃO sobrecarregar o negative prompt. Fontes específicas da pesquisa:

### Promptsera (SDXL específico)
> Keep it minimal. 6-token version for portraits:
> `bad anatomy, poorly drawn hands, text, watermark, deformed, plastic skin`

### GensGPT (2026 Expert Guide)
> Universal anatomy negative for SDXL:
> `bad anatomy, bad hands, missing fingers, extra fingers, fused fingers, deformed, blurry, low quality, extra limbs, missing limbs, bad proportions, disfigured, ugly`

### ZSky AI (Artifact Guide)
> Per-body-part negative strategy: only add the block that matches the visible failure
> Don't overload with 50 hand-words — it confuses SDXL

### Stable Diffusion Tutorial (anatomia)
> SDXL prefers CFG 5-8 and negative prompt less is more
> Rule: if adding a negative causes another body part to get worse, remove it

### The Right GPT (Negative Prompt Strength)
| Tipo | CFG Recomendado | Neg Scale |
|------|----------------|-----------|
| Mãos/Dedos | 6.0-7.5 | 1.5-2.0 |
| Proporções Corporais | 6.5-8.0 | 1.5-2.0 |
| Rosto/Pele | 5.5-7.0 | 1.0-1.5 |
| Qualidade/Artifacts | 6.0-7.5 | 1.5-2.0 |

## Negative Prompt Final Usado em build_prompt()
Baseado em `negativo.txt` + extensão SDXL:
```text
{base_negativo}, bad anatomy, poorly drawn hands, malformed hands, extra fingers, missing fingers, fused fingers, too many fingers, mutated hands, text, watermark, deformed, plastic skin, extra limbs, missing limbs, blurred, low quality, jpeg artifacts, signature, username, cropped, out of frame, worst quality, normal quality, bad proportions, cloned face, disfigured, merged bodies, character blending
```

## Anti-Padrões a Evitar (baseado na pesquisa)
1. **Sobrecarga de negatives** → confunde o modelo, degrada qualidade geral
2. **Negatives genéricos** → `bad anatomy` sozinho não resolve problema específico
3. **Adicionar negativos de tudo** → se a mão melhora mas o rosto piora, remover terms de rosto
4. **Ignorar CFG scale** → negatives só funcionam com CFG adequado (6-8 para SDXL)

## Negative Prompt por Cenário (Recomendado)
| Cenário | Negative Extra |
|---------|----------------|
| Close-up rosto | `asymmetric face, distorted face, blurry face` |
| Mão visível | `extra fingers, missing fingers, fused fingers, deformed hands` |
| Corpo inteiro | `bad proportions, missing limbs, out of frame` |
| Grupo | `character blending, merged bodies, distinct bodies` |
| Praia | `sand texture on skin, plastic water` |
| Escuro/noite | `overexposed, blown highlights, too dark` |