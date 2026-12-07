# ADetailer Pipeline — 3 Tabs Ativos

## Localização
`scripts/batch/gerar-lote.py` — configuração no `build_prompt()` → `alwayson_scripts["ADetailer"]`

## O que faz
ADetailer é uma extensão do Forge WebUI que faz inpainting automático em regiões específicas do corpo. Detecta bounding boxes e regenera apenas aquela área com prompts específicos.

## 3 Tabs Configurados

### 1. Rosto (`face_yolov8n.pt`)
| Parâmetro | Valor |
|-----------|-------|
| Modelo | `face_yolov8n.pt` |
| Denoising | 0.35 |
| Confidence | 0.3 |
| Mask blur | 4 |
| Prompt | `beautiful detailed face, perfect face, highly detailed face, symmetric face` |
| Negative | `deformed face, ugly face, bad face, asymmetric face, distorted face` |
| Padding | 48px |

### 2. Olhos (`full_eyes_detect_v1.pt`)
| Parâmetro | Valor |
|-----------|-------|
| Modelo | `full_eyes_detect_v1.pt` |
| Denoising | 0.45 |
| Confidence | 0.35 |
| Mask blur | 4 |
| Prompt | `beautiful detailed eyes, detailed iris, intricate iris, natural eye highlights, symmetric eyes` |
| Negative | `glowing eyes, bright eyes, cross-eyed, deformed eyes, asymmetric eyes` |
| Padding | 32px |

### 3. Mãos (`hand_yolov8n.pt`) — NOVO, 30/07/2026
| Parâmetro | Valor |
|-----------|-------|
| Modelo | `hand_yolov8n.pt` |
| Denoising | 0.35 |
| Confidence | 0.3 |
| Mask blur | 4 |
| Prompt | `perfect hands, five fingers on each hand, detailed fingers, elegant hands, beautiful hands, well manicured nails, detailed fingernails, smooth skin on hands` |
| Negative | `bad hands, extra fingers, fused fingers, missing fingers, extra digit, fewer digits, mutated hands, poorly drawn hands, deformed hands, extra arms, extra limbs, disfigured hands, mangled hands, multiple fingers` |
| Padding | 48px |

## Modelos ADetailer Disponíveis
Todos em `webui/models/adetailer/`:

| Modelo | Uso |
|--------|-----|
| `face_yolov8n.pt` / `face_yolov8s.pt` / `face_yolov9c.pt` | Rostos |
| `full_eyes_detect_v1.pt` | Olhos (modelo 2024, 2000 imagens) |
| `hand_yolov8n.pt` / `hand_yolov8s.pt` / `hand_yolov9c.pt` | Mãos |
| `pussyV2.pt` / `vagina-v4.2.pt` | Genitália |
| `adetailer_nipples_segm_v20` | Seios |
| `female-breast-v4.7.pt` | Seios (alternativo) |
| `person_yolov8m-seg.pt` | Corpo inteiro |
| `cockAndBallDetection2D_v20.pt` | Pênis |
| `assdetailer-seg.pt` | Nádegas |

## Modelos NÃO instalados mas recomendados pela pesquisa
- `full_bodypose_yolov8n.pt` — pose completa do corpo
- `hand_yolov8x.pt` — versão maior (mais precisa, mais VRAM)

## Por que Mãos é Importante
Segundo todas as fontes pesquisadas, mãos são o erro #1 em geração SDXL. O modelo tem dificuldade com a geometria complexa de 5 dedos. ADetailer de mãos resolve 90% dos casos de:
- Dedos extras
- Dedos faltando
- Dedos fundidos
- Mãos derretidas

## Configuração Recomendada por Cenário
| Cenário | Mãos | Rosto | Olhos |
|---------|------|-------|-------|
| Close-up rosto | Opcional | ✅ | ✅ |
| Corpo inteiro | ✅ | ✅ | ✅ |
| Grupo 3+ | ✅ | ✅ | ✅ |
| Praia/paisagem | ✅ | ✅ | Opcional |
| Close-up mãos | ✅ (denoise alto) | ❌ | ❌ |