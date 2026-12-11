# Character Sheet — Ficha de Personagem

## Objetivo
Template estruturado para documentar um personagem de forma que qualquer modelo de IA (Stable Diffusion, Pony, Flux, Illustrious) consua gerar o mesmo rosto e aparência consistentemente em diferentes cenas, poses e roupas.

## Conceitos-chave
- Character Sheet: ficha de personagem com todas as descrições detalhadas
- Reference Image: foto de referência do rosto para identidade facial (usada com IP-Adapter, PuLID, InstantID)
- Identity Preservation: método de manter o rosto consistente entre gerações
- LoRA: modelo pequeno treinado em 20-100 fotos da personagem para consistência máxima
- Trigger Word: palavra que ativa a LoRA ou embedding da personagem
- Appearance Attributes: cabelo, cor de olhos, corpo, altura, tom de pele
- Clothing Preferences: roupas padrão da personagem e como são descritas em prompts
- Pose References: poses comuns que a personagem faz bem
- Style: estilo artístico consistente (anime, realistic, 3D)
- Quality Tags: tags que garantem qualidade mínima na geração
- Negative Traits: defeitos comuns a evitar (extra fingers, bad anatomy, low quality)

## Como funciona
1. Crie uma pasta para a personagem (ex: `characters/lila/`)
2. Dentro da pasta, coloque:
   - `sheet.md` — esta ficha de personagem
   - `face.png` — foto de referência do rosto
   - `lora.safetensors` — LoRA treinada da personagem (opcional, mas recomendado)
3. No ComfyUI ou Forge, use a ficha como guia para montar o prompt
4. Selecione o método de preservação facial:
   - PuLID (mais rápido, boa qualidade)
   - InstantID (zero-shot, sem treino)
   - IP-Adapter Face (controle de estilo + identidade)
   - LoRA (consistência máxima a longo prazo)
5. Monte o prompt seguindo a ficha
6. Gere e avalie — ajuste o weight da identidade facial se o rosto não corresponder
7. Salve gerações boas como referência para refinar a ficha

## Ideias reutilizáveis para MakaiCode
- Character sheet como asset metadata — dados do asset no MakaiCode renderer
- Reference image as texture source — imagem de referência como textura no MakaiCode
- LoRA as module extension — extensão de asset no MakaiCode plugin system
- Negative traits as constraint exclusion — restrições de qualidade no MakaiCode
- Quality tags as base render config — configuração mínima de qualidade no MakaiCode
- Trigger word as asset ID — identificador único do asset no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode como pipeline principal
- Não se aplica à arquitetura de módulos do MakaiCode (compat/runtime/renderer/desktop)
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à lógica de efeitos do MakaiCode (xray, bloom, etc.)
- Não se aplica ao training de modelos de IA em si (é uso de modelos existentes)

## Template de Ficha

```markdown
# Character Sheet: [Nome]

## Identity
- **Name:** [Nome]
- **Trigger:** [palavra_gatilho]
- **Reference Image:** face.png
- **Identity Method:** PuLID / InstantID / IP-Adapter / LoRA
- **Identity Weight:** 0.5–1.0

## Appearance
- **Hair:** [descrição]
- **Eyes:** [cor]
- **Body:** [proporções]
- **Height:** [altura]
- **Skin:** [tom de pele]

## Clothing (Default)
- [roupa principal]
- [acessórios]

## Clothing (Alternatives)
- [alternativa 1]
- [alternativa 2]

## Style
- [anime / realistic / 3D]
- [detalhamento]
- [sombreamento]

## Quality Tags
masterpiece, best quality, [tags de qualidade específicas do modelo]

## Negative Traits
- extra fingers
- bad anatomy
- low quality
- deformed
```