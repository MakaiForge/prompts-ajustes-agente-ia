# build_prompt() — Construtor de Prompts para Geração em Lote

## Localização
`scripts/batch/gerar-lote.py` — função `build_prompt(steps, seed, template_data, force_hires=False)`

## O que faz
Constrói o payload JSON completo para enviar à API `/sdapi/v1/txt2img` do Forge WebUI.

## Entradas
| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `steps` | int | Número de steps (mínimo 15, efetivo: max(steps, 35)) |
| `seed` | int | Seed aleatória para a geração |
| `template_data` | dict | Dicionário com: `personagens`, `cena`, `roupa`, `posicao`, `category` |
| `force_hires` | bool | Força Hires Fix mesmo sem grupo |

## Lógica de Seleção de Modo

### Solo (1 personagem)
- Sem Forge Couple
- Prompt simples: `{common}, {personagem_tags}, {roupa}`
- CFG 6.5, Steps 35+

### Casal (2 personagens)
- Forge Couple ligado (FC 2 regiões horizontal)
- Região 1: `<c:{common}>, 2girls, 1girl, char1_parts, roupa`
- Região 2: `<c>, 2girls, 1girl, char2_parts, roupa`
- Separador: ` | `
- ADetailer 3 tabs (rosto + olhos + mãos)

### Grupo (3+ personagens)
- Sem Forge Couple (FC não lida bem com 3+ regiões)
- Prompt único com tags de grupo: `{common}, {tag_count}, {all_parts}, {roupa}`
- `tag_count`: `3girls`, `4girls`, etc.
- Hires Fix ativado automaticamente
- ADetailer 3 tabs

## Arquivo de Wildcards Lidos
Todos os wildcards ficam em `/mnt/095b808c-d45c-4a75-841e-c6d58f7ab9f7/ias/IAS/webui/wildcards/`

### Leitura Correta (não usar nome do arquivo)
`read_wildcard(category, name)` lê o CONTEÚDO do arquivo, não o nome.
- Pula linha de comentário `# ...`
- Retorna string multiline limpa

### Arquivos Lidos por build_prompt()
| Arquivo | Conteúdo |
|---------|----------|
| `estilo.txt` | Prompt de qualidade universal |
| `negativo.txt` | Prompt negativo base |
| `cena/{nome}.txt` | Descrição da cena (lida via read_wildcard) |
| `roupa/{nome}.txt` | Descrição da roupa (lida via read_wildcard) |
| `{posicao_dir}/{nome}.txt` | Descrição da posição |
| `personagens/{ch}/genero.txt` | `1girl` ou `1boy` |
| `personagens/{ch}/{atributo}.txt` | cabelo, olhos, boca, seios, bunda, pele, maquiagem, acessorios |

## Negative Prompt Ampliado
O negative prompt base (de `negativo.txt`) é complementado com:
```text
bad anatomy, poorly drawn hands, malformed hands, extra fingers,
missing fingers, fused fingers, too many fingers, mutated hands,
text, watermark, deformed, plastic skin, extra limbs, missing limbs,
blurred, low quality, jpeg artifacts, signature, username,
cropped, out of frame, worst quality, normal quality,
bad proportions, cloned face, disfigured, merged bodies, character blending
```

## ADetailer (sempre ativo)
3 tabs configurados:
1. **rosto**: `face_yolov8n.pt`, denoising 0.35, confidence 0.3
2. **olhos**: `full_eyes_detect_v1.pt`, denoising 0.45, confidence 0.35
3. **mãos**: `hand_yolov8n.pt`, denoising 0.35, confidence 0.3

## Hires Fix
Ativado automaticamente quando:
- `force_hires == True` (flag `--hires`)
- `num_chars >= 3` (grupo)
- `is_group == True` (categoria "grupo")

Config:
- Scale: 1.5x
- Upscaler: `4x-UltraSharp`
- Second pass steps: 15
- Denoising strength: 0.4

## Saída
Retorna um dict com o payload completo para `/sdapi/v1/txt2img`.