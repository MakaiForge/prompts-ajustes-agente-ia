# Forge Couple — Prompt Regional para Múltiplos Personagens

## Objetivo
Documentar o Forge Couple (extensão `sd-forge-couple`), que permite aplicar prompts diferentes para regiões da imagem usando sintaxe `<c:...>` e `Region N:`. Essencial para cenas com múltiplos personagens onde cada um precisa de atenção separada sem que o modelo funda ou troque características.

## Conceitos-chave
- **Common Prompt (`<c:...>`)**: Bloco de prompt compartilhado entre todas as regiões. Tudo que é comum (estilo, cena, ação) vai aqui. A sintaxe `<c:texto>` ou `{c:texto}` define o bloco, e `<c>` o referencia em cada região.
- **Region N (Label:)**: Cada região é definida por um label `Region 1 (Nome):`, `Region 2 (Nome):`, etc. O label permite identificar visualmente a região na UI.
- **Modo básico (linhas)**: Cada linha do prompt vira uma região. Separação por `\n` (quebra de linha).
- **Modo avançado (coordenadas)**: Define manualmente as coordenadas de cada região em percentual `[x1, x2, y1, y2, weight]`.
- **Global Effect**: A primeira ou última linha vira "fundo" que afeta a imagem inteira com peso reduzido (default 0.5).
- **Tile Mode**: Usado com SD Upscale para manter separação regional durante o upscale.
- **Couple Separator**: O caractere que separa as regiões (default `\n`, configurável).
- **Token Merging Ratio**: Forge Couple integra com Token Merging para reduzir oblea de cor entre regiões (config `fc_no_tile`).
- **Máscara personalizada**: Modo onde o usuário desenha as máscaras manualmente para cada região.
- **ORDEM DAS REGIÕES (confirmado na fonte)**: no modo básico o tile 0 fica à **ESQUERDA** (horizontal) ou no **TOPO** (vertical); o tile 1 à direita/baixo. Ver `lib_couple/mapping.py` e a doc `sd-webui/dupla-cfg-regional-reactor.md`.

## Como funciona

### Sintaxe básica (modo linhas)
```
<c:masterpiece, best quality, nsfw>
<c:lying on bed, white sheets, bedroom, soft lighting>
Region 1 (Lila): 2girls, 1girl, black hair, green eyes, (enormous breasts:1.3), pale skin, red eyeshadow
Region 2 (Betty): 2girls, 1girl, blonde hair, blue eyes, large breasts, pale skin, pink eyeshadow
```

### Common Prompts com `{ }` ou `< >` (recomendado)
```
{estilo:masterpiece, best quality, amazing quality, nsfw, explicit}
{cena:lying on bed, white sheets, dark wooden headboard, bedroom, window light, soft lighting}
{acao:kissing, french kiss, making out, yuri, lesbian, erotic, passionate, hugging, legs entangled}

Region 1 (Lila): 2girls, {estilo}, {cena}, {acao}, 1girl, black hair, very long hair, (emerald green eyes:1.3), (enormous breasts:1.3), pale skin, shiny skin, red eyeshadow, heavy blush, (pink heart earrings:1.5)
Region 2 (Betty): 2girls, {estilo}, {cena}, {acao}, 1girl, blonde hair, long hair, blue eyes, large breasts, big butt, pale skin, pink eyeshadow, light blush, moon hair ornament
```

### Regras de sintaxe
1. A definição `{chave:valor}` define um bloco reutilizável
2. A referência `{chave}` insere o valor naquela posição
3. A definição pode ser incluída ou não no prompt final (toggle "Include Definitions")
4. Cada bracket só pode conter UMA chave
5. `{ }` e `< >` funcionam igual — escolha o que não conflitar com sua sintaxe
6. Mínimo de 2 linhas (3 se Global Effect ativo)
7. Linhas vazias contam como região — não deixar linha vazia no final
8. SD1 e SDXL apenas — Flux não é suportado (removido na v6.0.0)

### Modo avançado com coordenadas
Mapping JSON para 2 personagens lado a lado:
```json
[[0.0, 0.5, 0.0, 1.0, 1.0], [0.5, 1.0, 0.0, 1.0, 1.0]]
```
Cada array interno = `[x1, x2, y1, y2, weight]`:
- `x1, x2`: range horizontal em percentual (0.0 a 1.0)
- `y1, y2`: range vertical em percentual (0.0 a 1.0)
- `weight`: peso da atenção na região (0.0 a 5.0)

### Modo máscara
- Cada camada é uma imagem em escala de cinza
- Apenas pixels **branco puro** (255, 255, 255) contam como máscara
- Cores diferentes funcionam como "borracha"
- Cada camada tem peso ajustável + linha de prompt

### LoRAs em regiões
LoRAs podem ser usados nas linhas de região normalmente:
```
Region 1 (Lila): <lora:lila-char-v2:0.8>, 2girls, 1girl, black hair...
Region 2 (Betty): <lora:betty-char-v2:0.8>, 2girls, 1girl, blonde hair...
```
A eficácia depende de como os conceitos do LoRA interagem entre si.

### Exemplo completo com ADetailer
Prompt no Forge Couple:
```
{estilo:masterpiece, best quality, nsfw, explicit}
{cena:bedroom, white sheets, dark wooden headboard, window light}
{acao:hugging, french kiss, yuri, lesbian, passionate, legs entangled}

Region 1 (Lila): 2girls, {estilo}, {cena}, {acao}, 1girl, lila, black hair, (emerald green eyes:1.3), (enormous breasts:1.3), (pink heart earrings:1.5), red eyeshadow, heavy blush
Region 2 (Betty): 2girls, {estilo}, {cena}, {acao}, 1girl, betty, blonde hair, blue eyes, large breasts, moon hair ornament, pink eyeshadow, light blush
```

ADetailer prompt (campo separado):
```
beautiful detailed face, perfect face, lila, (emerald green eyes:1.3), red eyeshadow, heavy blush, (pink heart earrings:1.5) [SEP] beautiful detailed face, perfect face, betty, blue eyes, pink eyeshadow, light blush, moon hair ornament
```

Negative (compartilhado):
```
lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fused fingers, mutated hands, poorly drawn face, deformed eyes, cross-eyed, bad feet, censored, clothing, fully clothed, closed legs, small breasts, flat chest, no sweat, blue hair
```

## Ideias reutilizáveis para MakaiCode
- **Template system com variáveis**: O padrão `{chave:valor}` do Forge Couple pode ser adaptado para templates de shader ou cena no MakaiCode, onde parâmetros comuns são definidos uma vez e reutilizados em múltiplos contexts.
- **Renderização por região**: O conceito de dividir a tela em regiões com prompts diferentes pode inspirar um sistema de multi-viewport rendering no MakaiCode, onde cada wallpaper renderiza em uma região específica da tela.
- **Modular prompt → modular shader**: Assim como prompts são divididos em Common + Regions, shaders MakaiCode podem ser divididos em headers comuns + variações por efeito.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Toda a sintaxe de prompt SD é específica do Forge/WebUI — não há equivalente direto no motor C++.
- **NÃO se aplica**: Token Merging, máscaras de atenção, e condicionamento regional são conceitos de diffusion models — não se traduzem para rendering OpenGL.
- **NÃO se aplica**: Flux models não suportam Forge Couple (SD 1.5 e SDXL apenas).
