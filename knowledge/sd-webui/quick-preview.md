# quick_preview() — Preview Rápido com WD14 Quality Check

## Localização
`scripts/batch/gerar-lote.py` — funções `quick_preview()` e `analyze_image_wd14()`

## O que faz
Gera uma imagem em preview (8 steps, baixa qualidade) e analisa com WD14 Tagger antes de fazer a geração completa. Se o preview detectar tags ruins (`bad_hands`, `extra_fingers`, `blurry`, etc.), descarta e tenta nova seed — economizando tempo de GPU em gerações que resultariam em imagem ruim.

## Fluxo
```
1. build_prompt(8 steps, seed, template) → params de preview
2. Remove ADetailer e Forge Couple dos params (não precisa no preview)
3. POST /sdapi/v1/txt2img → imagem em base64
4. POST /tagger/v1/interrogate → análise WD14
5. Verifica se tags ruins existem
6. Se limpo: retorna dict com seed aprovada
7. Se sujo: tenta próxima seed (seed + 1, + 2, ...)
8. Após N tentativas: retorna None (todas falharam, pula)
```

## Entrada
| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `template_data` | dict | Template de geração |
| `seed` | int | Seed inicial |

## Saída
- **Dict** com: `preview_b64`, `tags`, `rating`, `bad_tags`, `good_tags`, `quality_score`, `passed`
- **None** se preview falhar ou todas as N tentativas tiverem tags ruins

## Tags Ruins (BAD_TAGS)
```python
BAD_TAGS = {
    "bad_hands", "bad_anatomy", "extra_fingers", "missing_fingers",
    "extra_limbs", "mutated", "deformed", "blurry", "lowres",
    "worst_quality", "low_quality", "out_of_frame", "cropped",
    "extra_arms", "extra_legs", "fused_fingers", "too_many_fingers",
    "bad_proportions", "disfigured", "ugly", "poorly_drawn_hands",
}
```

## Tags Boas (GOOD_TAGS)
```python
GOOD_TAGS = {
    "masterpiece", "best_quality", "perfect_hands", "five_fingers",
}
```

## Endpoint WD14
`POST http://127.0.0.1:7860/tagger/v1/interrogate`
```json
{
    "image": "<base64>",
    "model": "wd14-convnextv2.v1",
    "threshold": 0.35
}
```

## Uso
```bash
# Com preview máximo de 5 tentativas por imagem
python3 scripts/batch/gerar-lote.py --count 10 --preview 5

# Sem preview (comportamento original, mais rápido)
python3 scripts/batch/gerar-lote.py --count 10 --preview 0
```

## Custo por Imagem
- Preview alone: ~3s (8 steps, sem ADetailer, sem Hires)
- Full gen: ~15-45s (35+ steps, com ADetailer, opcional Hires)
- Economia: se preview detecta erro na 1ª tentativa, a full gen é pulada — economia de ~80% GPU por imagem descartada

## Flags
| Flag | Default | Descrição |
|------|---------|-----------|
| `--preview` | 0 (desligado) | Número máximo de tentativas de preview por imagem |