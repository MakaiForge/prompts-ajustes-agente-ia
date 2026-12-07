# ADetailer — Prompt com Múltiplos Alvos

## Objetivo
Documentar a sintaxe de prompt do ADetailer (After Detailer), extensão que aplica inpainting automático em regiões detectadas (rostos, mãos, genitália, olhos) usando modelos YOLO. Foco especial no token `[SEP]` para tratar múltiplas detecções com prompts diferentes — essencial para cenas com 2+ personagens.

## Conceitos-chave
- **ADetailer**: Extensão que detecta objetos (rosto, mão, olho, vagina) com YOLO e aplica inpainting focado em cada detecção.
- **`[SEP]` token**: Separador de prompts por detecção. Divide o prompt em segmentos — um para cada objeto detectado, na ordem de detecção.
- **`[SKIP]` token**: Pula uma detecção específica — não faz inpainting naquela região.
- **`[PROMPT]` token**: Herda o prompt principal da geração (txt2img/img2img). Permite estender com detalhes específicos.
- **Ordem de detecção**: Os objetos são processados na ordem em que o modelo YOLO os detecta (geralmente por confidence score).
- **Fallback do último prompt**: Se houver mais detecções que segmentos `[SEP]`, o último segmento é reutilizado para as restantes.
- **Multi-modelo**: É possível configurar múltiplos modelos ADetailer (ex: face_yolov8n.pt + hand_yolov8n.pt) que rodam em sequência.
- **Denoising dinâmico**: Ajusta automaticamente o denoising strength baseado no tamanho da máscara (config `ad_dynamic_denoise_power`).
- **Crop otimizado**: Calcula o crop ideal ao redor da máscara para maximizar qualidade do inpainting.

## Como funciona

### `[SEP]` — Separador de Prompts por Detecção
O prompt do ADetailer é dividido pelo regex `\s*\[SEP\]\s*`. Cada segmento é aplicado a um objeto detectado na ordem.

**Exemplo para 2 rostos:**
```
masterpiece, 1girl, lila, (emerald green eyes:1.3), red eyeshadow, heavy blush, (pink heart earrings:1.5) [SEP] masterpiece, 1girl, betty, blue eyes, pink eyeshadow, light blush, moon hair ornament
```
- 1º rosto detectado (Lila): recebe o prompt 1
- 2º rosto detectado (Betty): recebe o prompt 2
- Se houver 3+ rostos: prompt 2 se repete para os extras

### `[SKIP]` — Pular Detecção
Se um segmento for exatamente `[SKIP]`, aquela detecção é pulada (sem inpainting).

**Exemplo:**
```
masterpiece, 1girl, red hair [SEP] [SKIP] [SEP] masterpiece, 1girl, blue hair
```
- Detecção 1: faz inpainting com prompt 1
- Detecção 2: pula (sem inpainting)
- Detecção 3: faz inpainting com prompt 3

### `[PROMPT]` — Herdar Prompt Principal
`[PROMPT]` é substituído pelo prompt principal da geração (do txt2img/img2img).

**Exemplo:**
- Prompt principal: `masterpiece, best quality, 1girl, black hair, green eyes`
- ADetailer prompt: `[PROMPT], detailed face, perfect eyes`
- Resultado: `masterpiece, best quality, 1girl, black hair, green eyes, detailed face, perfect eyes`

### Configurações típicas por alvo

**Rosto** (`face_yolov8n.pt`):
```json
{
  "ad_model": "face_yolov8n.pt",
  "ad_prompt": "beautiful detailed face, perfect face, highly detailed face, intricate iris [SEP] beautiful detailed face, perfect face, highly detailed face, blue eyes, pink eyeshadow",
  "ad_negative_prompt": "deformed face, ugly face, bad anatomy face, asymmetric eyes, cross-eyed, deformed eyes, blurry face, low quality face, poorly drawn face, mutated face, glowing eyes, bright eyes, excessive eye shine",
  "ad_confidence": 0.3,
  "ad_dilate_erode": 4,
  "ad_mask_blur": 4,
  "ad_denoising_strength": 0.35,
  "ad_inpaint_only_masked": true,
  "ad_inpaint_only_masked_padding": 48
}
```

**Mãos** (`hand_yolov8n.pt`):
```json
{
  "ad_model": "hand_yolov8n.pt",
  "ad_prompt": "perfect hands, detailed hands, five fingers on each hand, beautiful fingers, correct number of fingers, realistic fingers",
  "ad_negative_prompt": "bad hands, mutated hands, poorly drawn hands, extra fingers, missing fingers, fused fingers, too many fingers, fewer digits, extra digit, deformed hands, claw hands",
  "ad_denoising_strength": 0.4
}
```

**Olhos** (`PitEyeDetailer-v2-seg.pt`):
```json
{
  "ad_model": "PitEyeDetailer-v2-seg.pt",
  "ad_prompt": "beautiful detailed eyes, intricate iris, detailed iris, natural highlights, soft eye reflection, realistic anime eyes, sharp eyes, clear eyes, depth in eyes",
  "ad_negative_prompt": "glowing eyes, bright eyes, excessive shine, light leaking, bloom, lens flare, overexposed eyes, sparkle outside eyes, blurry eyes, deformed eyes, cross-eyed, empty eyes, flat eyes",
  "ad_confidence": 0.4,
  "ad_mask_blur": 4,
  "ad_denoising_strength": 0.35,
  "ad_inpaint_padding": 16
}
```

**Genitália** (`pussyV2.pt`):
```json
{
  "ad_model": "pussyV2.pt",
  "ad_prompt": "detailed vagina, beautiful pussy, pink vagina, realistic vagina, wet vagina, detailed genitalia",
  "ad_negative_prompt": "bad anatomy, deformed, ugly, low detail, blurry, censored, mosaic",
  "ad_denoising_strength": 0.35,
  "ad_inpaint_padding": 16
}
```

### Ordem dos modelos ADetailer
Múltiplos modelos rodam EM SEQUÊNCIA, cada um processando sua detecção:
1. `face_yolov8n.pt` → detecta e refina rostos
2. `hand_yolov8n.pt` → detecta e refina mãos
3. `female-breast-v4.7.pt` → detecta e refina seios (se usado)
4. `pussyV2.pt` → detecta e refina genitália (se usado)

Cada modelo posterior trabalha sobre a imagem já refinada pelo anterior.

### ADetailer na API (alwayson_scripts)
```json
{
  "alwayson_scripts": {
    "ADetailer": {
      "args": [
        true,
        false,
        {
          "ad_model": "face_yolov8n.pt",
          "ad_prompt": "lila face, (emerald green eyes:1.3), red eyeshadow [SEP] betty face, blue eyes, pink eyeshadow",
          "ad_negative_prompt": "bad face, deformed",
          "ad_confidence": 0.3,
          "ad_mask_blur": 4,
          "ad_denoising_strength": 0.35,
          "ad_inpaint_only_masked": true,
          "ad_inpaint_only_masked_padding": 48
        },
        {
          "ad_model": "hand_yolov8n.pt",
          "ad_prompt": "perfect hands, five fingers",
          "ad_negative_prompt": "bad hands, extra fingers",
          "ad_denoising_strength": 0.4
        }
      ]
    }
  }
}
```

### Integração com Forge Couple
O ADetailer roda DEPOIS da geração completa do Forge Couple. O fluxo é:
1. Forge Couple gera a imagem base com regiões separadas
2. ADetailer detecta rostos na imagem
3. Aplica `[SEP]` prompt para cada rosto detectado
4. Faz inpainting em cada rosto com seu prompt específico
5. (Opcional) Hand ADetailer refina mãos em seguida

### Dicas práticas
- **Para 2 personagens**: Use 2 segmentos `[SEP]` no prompt do rosto, um com as características de cada personagem
- **Ordem importa**: O primeiro segmento vai para o primeiro rosto detectado (geralmente o maior/mais central)
- **Negativo é único**: O `ad_negative_prompt` NÃO suporta `[SEP]` — o mesmo negativo é aplicado a todos
- **Denoising baixo (0.25-0.35)** para rostos (muda pouco), mais alto (0.4-0.5) para mãos (precisa de mais correção)
- **Padding maior (48)** para rostos (contexto necessário), menor (16-32) para olhos/genitália
- **Confidence 0.3** é o padrão ideal — captura a maioria das detecções sem falsos positivos

## Ideias reutilizáveis para MakaiCode
- **Pipeline de pós-processamento em cascata**: O modelo ADetailer (face → hands → genitals) é análogo a um pipeline de pós-efeitos onde cada estágio refina a saída do anterior — padrão aplicável ao sistema de efeitos do MakaiCode.
- **Detecção + refinamento por região**: ADetailer detecta uma região e aplica um tratamento específico — similar a como o MakaiCode poderia detectar monitores e aplicar configurações de wallpaper por display.
- **Fallback de prompt**: O `[PROMPT]` token que herda o contexto principal é um padrão útil para templates de configuração no MakaiCode.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: ADetailer é específico do ecossistema SD/Forge — não há detecção YOLO ou inpainting no motor C++.
- **NÃO se aplica**: `[SEP]`, `[SKIP]`, `[PROMPT]` são tokens exclusivos do ADetailer — não funcionam em outros contextos.
- **NÃO se aplica**: Modelos YOLO de detecção (face, hand, breast, pussy) são específicos para geração de imagens SD.
