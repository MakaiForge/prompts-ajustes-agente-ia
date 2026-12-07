# Prompt Template — Template de Prompt Reutilizável

## Objetivo
Template structure para prompts que permite trocar apenas o cenário mantendo o resto fixo, facilitando a geração consistente de múltiplas imagens da mesma personagem em diferentes contextos.

## Conceitos-chave
- Prompt Template: estrutura fixa de prompt onde só muda a parte do cenário
- Character Block: bloco de descrição da personagem que permanece fixo
- Scene Block: bloco que muda (cenário, pose, iluminação)
- Style Block: bloco de estilo artístico que permanece fixo
- Negative Block: bloco de exclusões que permanece fixo
- Placeholder syntax: `{{character}}`, `{{scene}}`, `{{style}}` para campos substituíveis
- Composition terms: palavras que definem disposição dos elementos (foreground, background, left, right)
- Lighting modifiers: termos que definem iluminação (studio, natural, dramatic, soft)
- Camera angle: perspectiva (from_front, from_behind, from_side, low_angle, bird_eye)
- Quality markers: início do prompt com tags de qualidade do modelo

## Como funciona
1. Defina a estrutura do template com blocos fixos e variáveis
2. Preencha apenas a parte variável (cena) quando quiser gerar uma nova imagem
3. Use o template completo no prompt do modelo
4. Gere a imagem — o personagem e estilo permanecem consistentes
5. Varie apenas o bloco de cenário para criar variações

## Template Básico (SDXL / Illustrious)

```
[Quality tags], [Character description], [Scene description], [Style], [Camera angle]
Negative: [standard negative prompt]
```

## Template com Blocos Substituíveis

```
{{quality}}, {{character}}, {{scene}}, {{style}}

Negative: {{negative}}
```

Exemplo preenchido:
```
masterpiece, best quality, 1girl, long blonde hair, blue eyes, white hoodie, black skirt, sneakers,
sitting in front of a gaming PC, bedroom, room, warm ambient lighting,
anime illustration, high detail, soft shading,
from_front, eye_level

Negative: low quality, worst quality, blurry, deformed, extra fingers, bad anatomy, cartoon, 3d
```

## Template para Multi-Method (com identidade facial)

```
{{identity_method}}: {{reference_image}},
{{quality}}, {{character_description}}, {{scene}}, {{style}}, {{camera}}
Negative: {{negative_prompt}}
```

Exemplo com PuLID:
```
PuLID: lila_face.png,
masterpiece, best quality, Lila sitting in front of a gaming PC, bedroom, warm lighting,
anime illustration, high detail, soft shading,
from_front, eye_level
Negative: low quality, worst quality, blurry, deformed, extra fingers, bad anatomy
```

## Ideias reutilizáveis para MakaiCode
- Template pattern como configuração reutilizável no MakaiCode
- Placeholder syntax como template de configuração para assets
- Quality markers as base render config — no MakaiCode, qualidade mínima como config padrão
- Scene block as dynamic asset — trocar cenário sem alterar pipeline no MakaiCode
- Multi-method composition — combinar múltiplas técnicas no MakaiCode renderer
- Negative block as exclusion rules — regras de exclusão no pipeline do MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode como pipeline direto
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à lógica de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine (usos UI)