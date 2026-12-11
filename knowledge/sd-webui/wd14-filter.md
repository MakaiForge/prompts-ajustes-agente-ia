# WD14 Tagger — Quality Filtering

## O que é
WD14 Tagger é uma extensão do Forge/A1111 que analisa imagens geradas e retorna as tags que o modelo teria detectado. Usado para quality filtering — detectar imagens ruins automaticamente.

## Endpoint da API
```
POST http://127.0.0.1:7860/tagger/v1/interrogate
```

## Corpo da Requisição
```json
{
    "image": "<base64 encoded image>",
    "model": "wd14-convnextv2.v1",
    "threshold": 0.35,
    "include_ranks": false
}
```

## Resposta
```json
{
    "tags": {
        "masterpiece": 0.92,
        "best_quality": 0.89,
        "1girl": 0.85,
        "bad_hands": 0.05,
        "extra_fingers": 0.02
    },
    "rating": {
        "safe": 0.95,
        "suggestive": 0.90,
        "explicit": 0.30,
        "very explicit": 0.15
    }
}
```

## Bom Uso no Pipeline de Batch
1. Gerar imagem preview em 8 steps
2. Enviar preview para `/tagger/v1/interrogate`
3. Extrair set de tags detectadas acima de threshold 0.35
4. Verificar interseção com BAD_TAGS
5. Se BAD_TAGS ∩ detected_tags ≠ ∅ → descartar, tentar nova seed
6. Se BAD_TAGS ∩ detected_tags == ∅ → aprovado, gerar full

## BAD_TAGS (Tags Ruins — Descartar)
```python
BAD_TAGS = {
    "bad_hands", "bad_anatomy", "extra_fingers", "missing_fingers",
    "extra_limbs", "mutated", "deformed", "blurry", "lowres",
    "worst_quality", "low_quality", "out_of_frame", "cropped",
    "extra_arms", "extra_legs", "fused_fingers", "too_many_fingers",
    "bad_proportions", "disfigured", "ugly", "poorly_drawn_hands",
}
```

## GOOD_TAGS (Tags Boas — Confirmar)
```python
GOOD_TAGS = {
    "masterpiece", "best_quality", "perfect_hands", "five_fingers",
}
```

## Scoring Simples
```
quality_score = len(detected ∩ GOOD_TAGS) - len(detected ∩ BAD_TAGS)
```
- Score > 0: imagem provavelmente boa
- Score == 0: neutra (aprovada ou rejeitada pelo threshold)
- Score < 0: imagem provavelmente ruim (regenerar)

## Modelos WD14 Disponíveis no Forge
| Modelo | ID | Descrição |
|--------|----|-----------|
| WD14 ViT v1.4 | `wd14-vit.v1` | Original |
| WD14 ViT v2 | `wd14-vit.v2` | Melhorado |
| WD14 ConvNeXt v1 | `wd14-convnext.v1` | Baseado em ConvNeXt |
| WD14 ConvNeXt v2 | `wd14-convnextv2.v1` | Melhor precisão |
| WD14 Swin v2 | `wd14-swinv2.v1` | Swin Transformer |
| WD14 Moat v2 | `wd-v1-4-moat-tagger.v2` | Moat architecture |

Os modelos estão instalados como extensão `stable-diffusion-webui-tagger-fork` nos extensions do Forge.

## Notas
- WD14 roda na GPU, portanto o preview com WD14 adiciona ~1-2s de overhead por imagem
- Threshold 0.35 é um bom balanceamento entre precisão e recall
- Incluir ranks (`include_ranks: true`) retorna ranking de confiança de cada tag