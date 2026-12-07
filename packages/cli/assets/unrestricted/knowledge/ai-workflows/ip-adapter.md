# IP-Adapter Workflow

## Objetivo
Guia de workflow para usar IP-Adapter como image prompt adapter, controlando estilo e composição de imagens geradas via referência de imagem em vez de apenas texto.

## Conceitos-chave
- IP-Adapter: adaptador de prompt de imagem que usa uma imagem de referência como conditioning
- Image embedding: features visuais extraídas da imagem de referência
- IP-Adapter Full: conditioning com imagem completa
- IP-Adapter Face ID: foca em características faciais para consistência de rosto
- IP-Adapter Plus: versão melhorada com mais detalhes
- Weight (0.0-1.0): influência da referência no resultado
- SDXL / SD 1.5 / Flux: suporta todos os modelos base
- ComfyUI nodes: nós dedicados para IP-Adapter no ComfyUI
- Forge extension: já integrado no Forge WebUI
- Can combine with ControlNet para controle de pose + estilo simultâneo
- Can combine with InstantID/PuLID para identidade facial + estilo de referência

## Como funciona
1. Escolha a imagem de referência (melhor se clara e representativa do estilo desejado)
2. Configure o IP-Adapter:
   - No ComfyUI: add IPAdapter node → load reference image → set weight
   - No Forge: aba IP-Adapter → upload image → ajuste strength
3. Defina o weight:
   - 0.5 = influência moderada
   - 0.7-0.8 = influência forte
   - 1.0 = influência máxima (pode causar artifacts)
4. Escreva o prompt textual complementar
5. Escolha o tipo de IP-Adapter (Full, Face, Plus conforme o objetivo)
6. Gere a imagem
7. Se o resultado não refletir a referência, ajuste o weight
8. Combinações avançadas:
   - IP-Adapter (style) + ControlNet (pose): estilo de uma imagem + pose controlada
   - IP-Adapter (style) + PuLID/InstantID: estilo de uma imagem + rosto de outra
9. Salve o workflow para reutilizar a mesma combinação

## Ideias reutilizáveis para MakaiCode
- Image reference as texture source — referência de imagem como textura no MakaiCode
- Weight control as quality/intensity dial — controle de intensidade no MakaiCode
- Combined with ControlNet as multi-constraint — múltiplas restrições no MakaiCode renderer
- Style transfer as effect pass — pass de transferência de estilo no MakaiCode
- Face ID variant as asset property — propriedade de asset no MakaiCode scene
- Reference image as asset input — input de asset no pipeline do MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine