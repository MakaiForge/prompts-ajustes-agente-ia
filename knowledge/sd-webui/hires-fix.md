# Hires Fix — Upscale de Alta Qualidade

## O que faz
Hires Fix gera a imagem em resolução nativa (1024×1024) e depois faz upscale 1.5x com mais steps para refinar detalhes. Resolve problemas de anatomia que são invisíveis em baixa resolução mas aparecem em alta resolução.

## Quando é Ativado em build_prompt()
Automático quando:
- `force_hires == True` (flag `--hires`)
- `num_chars >= 3` (grupo)
- `is_group == True` (categoria "grupo")

## Configuração
```python
{
    "enable_hr": True,
    "hr_scale": 1.5,
    "hr_upscaler": "4x-UltraSharp",
    "hr_second_pass_steps": 15,
    "hr_resize_x": 0,
    "hr_resize_y": 0,
    "denoising_strength": 0.4,
}
```

## Parâmetros
| Parâmetro | Valor | Significado |
|-----------|-------|-------------|
| `hr_scale` | 1.5 | Upscale 1.5x (1024 → 1536) |
| `hr_upscaler` | `4x-UltraSharp` | Algoritmo de upscale |
| `hr_second_pass_steps` | 15 | Steps adicionais no upscale |
| `denoising_strength` | 0.4 | Quanto o modelo pode mudar a imagem no segundo pass |
| `hr_resize_x/y` | 0 | Auto-calcular a partir do scale |

## Por que Funciona para Anatomia
- Em 1024×1024, a mão ocupa pouquíssimos pixels → modelo "acha" que 3 dedos são OK
- Em 1536×1536 (upscale), mão tem mais pixels → modelo consegue desenhar 5 dedos
- O segundo pass com denoise 0.4 permite "reimaginar" a área sem mudar composição geral

## Quando NÃO usar Hires Fix
- **Close-up de rosto**: ADetailer de rosto já resolve; Hires pode criar artifacts
- **Imagens muito grandes**: Hires pode exceder VRAM (1.5x × 1024 = 1536, cuidado com GPU de 8GB)

## Upscalers Disponíveis no Forge
- `4x-UltraSharp` — melhor para fotos realistas (padrão)
- `4x-ESRGAN` — bom para anime/ilustração
- `R-ESRGAN 4x+` — alternativa ESRGAN
- `Neural-Enhanced` — upscaler neural

## Custo
+50% tempo de geração (+15 steps adicionais) por imagem. Compensou a qualidade ganha.