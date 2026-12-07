# QA Guide — Resumo de Erros e Alterações por Cenário

## Erros Comuns por Tipo de Cena

### Praia / Água / Areia
| Erro | Causa | Correção |
|------|-------|----------|
| Pele parece areia | Modelo confunde textura de pele com areia | Negative: `no sand on skin` + positive `human skin texture` |
| Água parece vidro/plástico | Água mal modelada | Positive: `ocean waves, foam, transparent water, caustics` |
| Horizonte torto | Composição | Positive: `straight horizon, horizontal line` |
| Corpo enterrado na areia | O modelo entende "praia" como estar parcialmente enterrado | Positive: `lying on top of sand, body above sand` |
| Reflexos estranhos | Iluminação | Avoid: `mirror-like water` |

### Grupo (3+ Pessoas)
| Erro | Causa | Correção |
|------|-------|----------|
| Corpos fusionados | Modelo mescla pessoas | Negative: `no character blending, distinct bodies, separated` |
| Número errado de pessoas | Modelo perde a contagem | Tag `3girls` no INÍCIO do prompt |
| Rostos clonados | Mesmo seed → mesma face | Usar seeds diferentes por personagem |
| Membros extras | Confusão espacial | Negative: `extra limbs, extra arms, extra legs` |
| Perspectiva achatada | Grupo em linha reta | Positive: `depth, layered composition` |

### Fetiche (Mijo / Fezes / Pé / Outros)
| Erro | Causa | Correção |
|------|-------|----------|
| Líquido parece gel/chocolate | Fluidos mal treinados | Positive: `transparent liquid, water splash, realistic fluid` |
| Fezes parecem argila | Textura errada |Negative: `chocolate, clay, Play-Doh` |
| Pés sem dedos/fusionados | Falta de resolução | ADetailer mãos + specific negative |
| Posições anatomicamente impossíveis | Torção irreal | Positive: `realistic anatomy, possible pose` |

### Ambiente Escuro (Noite / Porão / Presídio)
| Erro | Causa | Correção |
|------|-------|----------|
| Ruído/grão excessivo | Iluminação baixa | Steps >= 35, CFG 6-7 |
| Corpos fantasmagóricos | Contraste extremo | Positive: `soft shadows, ambient light, rim lighting` |
| Detalhes sumem | Falta de luz | Positive: `single light source, dramatic lighting` |

### Roupas Específicas (Uniformes / Lingerie / Fantasia)
| Erro | Causa | Correção |
|------|-------|----------|
| Tecido parece pele | Modelo ignora roupa | Weight: `(lingerie:1.3), (uniform:1.2)` no prompt |
| Acessórios flutuando | Sem ancoragem | Positive: `wearing properly fitted` |
| Transparência mal feita | Confusão nude/roupa | Positive: `translucent fabric, see-through` |

### Geral (Qualquer Foto)
| Erro | Causa | Correção |
|------|-------|----------|
| Mãos deformadas | #1 erro SDXL | ADetailer mãos + negative específico |
| Duas cabeças | Aspect ratio muito vertical | Usar 1024×1024 (1:1) ou paisagem |
| Rosto assimétrico | Resolução insuficiente | ADetailer rosto + Hires Fix |
| Pele de plástico | Sem textura | Negative: `plastic skin` |
| Olhos brilhando anormalmente | Iluminação | Negative: `glowing eyes, bright eyes` |

## Correções Implementadas em gerar-lote.py

### Pipeline de Qualidade (3 Camadas)
```
1. validate_prompt()     → 0s CPU, verifica wildcards antes de gerar
2. quick_preview()       → 3s GPU, 8 steps + WD14 check, descarta ruins
3. Full generation       → 15-45s GPU, 35+ steps + ADetailer 3 tabs + Hires Fix
```

### ADetailer 3 Tabs (Atualizado 30/07/2026)
- Rosto: `face_yolov8n.pt`, denoising 0.35
- Olhos: `full_eyes_detect_v1.pt`, denoising 0.45  
- Mãos: `hand_yolov8n.pt`, denoising 0.35 (NOVO)

### Negative Prompt Ampliado (SDXL otimizado)
Adicionados anti-anatomia específicos além do base de `negativo.txt`:
- Anti mãos deformadas (10+ termos)
- Anti membros extras (4+ termos)
- Anti blending de personagens (4 termos)
- Anti quality baixa (6 termos)

### CFG Scale Atualizado
- Antes: `cfg_scale = 6` (genérico)
- Depois: `cfg_scale = 6.5` (pesquisa indica 6-7 como ideal para SDXL)

### Steps Mínimo
- Antes: 41
- Depois: 35 (pesquisa indica 30-40 como sweet spot para SDXL, 41+ para detalhes extras)

## Hires Fix Auto-Enabled
| Cenário | Hires? | Scale | Upscaler |
|---------|--------|-------|----------|
| Solo | Não (ADetailer já resolve) | - | - |
| Casal (2) | Não | - | - |
| Grupo (3+) | ✅ Sim | 1.5× | 4x-UltraSharp |
| Forced (`--hires`) | ✅ Sim | 1.5× | 4x-UltraSharp |

## Uso do Sistema Completo
```bash
# Geração básica (sem preview, sem Hires)
python3 batch/gerar-lote.py --count 10 --category lesbian

# Com preview rápido (até 5 tentativas por imagem)
python3 batch/gerar-lote.py --count 10 --category lesbian --preview 5

# Solo com Hires Fix forçado
python3 batch/gerar-lote.py --category solo --personagens lila --cena praia --roupa bikini --count 5 --hires --preview 3

# Grupo com configuração fixa
python3 batch/gerar-lote.py --category grupo --personagens "lila,betty,jessica" --roupa nua --position orgia --count 10 --preview 5

# Retomar lote interrompido
python3 batch/gerar-lote.py --count 100 --category lesbian --resume
```