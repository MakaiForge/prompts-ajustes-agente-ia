# Estouro de Cores por Termos Raros no Negative Prompt (SDXL/Illustrious)

## Objetivo
Diagnosticar e corrigir fotos SDXL/Illustrious com cores estouradas (saturação/clipping extremos) causadas por negative prompts com pesos altos e termos raros. Documenta a metodologia de isolamento A/B e as regras de pesos seguros, aprendida no projeto IAS (geração da personagem Betty).

## Conceitos-chave
- **Estouro de cor** = muitos pixels com saturação >150 e/ou clipping em 255 (pixels queimados). Medido com `mean_sat`, `sat>150%`, `sat>200%`, `clip%`.
- **Causa raiz típica**: termos RAROS (fora do vocabulário de treino do modelo) com PESOS ALTOS (1.5–1.9) no negative prompt. O modelo "compensa" o negativo forte com cores saturadas/queimadas.
- **Termos raros** = frases longas incomuns que o checkpoint não viu em treino: `incorrect hand anatomy`, `bad finger anatomy`, `melted hands`, `mangled hands`, `interlocked fingers`, `overexposed eyes`, `excessive eye shine`, `light leaking from eyes`, `star symbol`, `moon symbol`, `bloom`, `lens flare`.
- **Não é a causa**: sampler, scheduler (`""` → "Automatic" é benigno), ADetailer prompts, positivos com pesos moderados (1.2–1.4), Hires Fix. Cada caso precisa de isolamento A/B, não de chute.
- **ADetailer é inocentado com frequência**: o `hand_fix_aplicado: 0` no log significa que a 2ª passada pós-WD14 não disparou (WD14 não viu `bad_hands`), NÃO que o ADetailer tab de mãos não rodou — a tab principal sempre roda.

## Como funciona

### Regra de ouro de pesos no negativo
- Peso **≤ 1.3** para termos raros/anatômicos no negative prompt (ex.: `(extra fingers:1.2)`).
- Peso **1.4–1.6** só para tags comuns bem conhecidas do modelo (ex.: `(bad hands:1.5)`).
- **Nunca 1.7–1.9** em termos raros — é o gatilho clássico de estouro.
- Se um grupo de termos estoura mesmo assim, cortar primeiro os termos mais agressivos (anatomy/melted/mangled/interlocked) antes de abaixar pesos.

### Métrica de detecção (Python + Pillow)
```python
from PIL import Image
img = Image.open(path).convert("RGB")
px = list(img.getdata()); n = len(px)
sat = [max(p) - min(p) for p in px]
sat150 = sum(1 for s in sat if s > 150) / n * 100
clip = sum(1 for p in px if max(p) >= 250) / n * 100
# Referência: imagens OK ≈ sat>150 <5%, clip <12%. Estouro ≈ sat>150 >40%.
```

### Metodologia de isolamento A/B (determinística)
O ambiente Forge reproduz a MESMA receita byte a byte (mesmo md5). Isso permite testar hipóteses trocando UMA variável por vez:

1. Reproduzir a receita atual e confirmar o estouro: `reproduzir-receita-reforge.py <receita>.md5 --no-face --out /tmp/x.png`
2. Testar hipóteses, cada uma mudando APENAS uma coisa:
   - negativo antigo → novo (isola o negativo)
   - prompt antigo → novo (isola o prompt)
   - ADetailer antigo → novo (isola o ADetailer)
   - remover só um bloco de termos (isola o grupo exato)
3. Comparar a métrica de cada teste. A variável que transforma `sat>150` de <5% em >40% é a causa.
4. Exemplo real (Betty): anti-mancha pesada no negativo → 63% estourado; versão leve (pesos 1.2–1.3) → 0.4% OK. Bloco novo de dedos (pesos 1.7–1.9) → 58.7%; corrigido para 1.2 → 3.5%.

### Detecção de saturação por região
Para saber se o estouro é localizado (rosto/olhos = ADetailer) ou global (prompt/negativo base), medir por quadrantes:
```python
for r in range(4):
    for c in range(4):
        x0, y0, x1, y1 = c*w//4, r*h//4, (c+1)*w//4, (r+1)*h//4
        # amostrar sat>150 em cada quadrante
```
Estouro uniforme em todos os quadrantes → negativo/prompt base. Concentrado → ADetailer regional.

## Ideias reutilizáveis
- Validar qualquer mudança em negative prompt com um lote curto + métrica de saturação ANTES de rodar o lote completo.
- Manter uma versão "leve" dos negativos anti-artefato (pesos ≤1.3) como padrão; subir pesos só se o artefato persistir, testando sempre.
- Registrar cada lição como receita A/B no `/tmp` para reprodutibilidade e futuras consultas.

## O que NÃO se aplica
- Não se aplica a estouro causado por VAE trocado, fp8, tiled VAE ou checkpoint — esses têm assinaturas diferentes (verde/magenta, bloqueios) e não respondem a peso de prompt.
- Não se aplica a SD 1.5/Pony/Flux sem revalidar: o vocabulário e a sensibilidade a peso mudam por base.
- `[SEP]` no prompt do ADetailer é para multi-personagem (bounding box por posição), não tem relação com estouro.
