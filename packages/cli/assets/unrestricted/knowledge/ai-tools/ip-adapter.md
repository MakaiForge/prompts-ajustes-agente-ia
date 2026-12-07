# IP-Adapter (Image Prompt Adapter)

## Objetivo
Adaptador de prompt de imagem que permite usar uma imagem de referência como entrada para guiar a geração de texto→imagem, controlando estilo, composição e conteúdo sem depender apenas de texto.

## Conceitos-chave
- Image prompt: usa uma imagem de referência ao invés de/descrever apenas com texto
- Image embedding: extrai features visuais da imagem de referência e usa como conditioning
- Image Prompt Controller: tipo de IP-Adapter que atua como "controle" sobre o resultado
- Face ID: variantes que preservam identidade facial (IP-Adapter Plus Face)
- Style transfer: usa imagem de referência para definir o estilo artístico da geração
- Full-face: variantes que capturam o rosto inteiro para maior consistência facial
- SDXL, SD 1.5, Flux: suporta SD 1.5, SDXL e modelos Flux
- ComfyUI nodes: nós dedicados no ComfyUI para IP-Adapter workflows
- Forge integration: extensão IP-Adapter no Forge WebUI
- Multi-modal prompts: combina prompt textuais + imagem de referência simultaneamente
- Weight control: ajusta a influência da imagem de referência (0.0-1.0)
- Combined with ControlNet: pode usar IP-Adapter + ControlNet juntos para controle total
- Combined with InstantID: pode combinar IP-Adapter + InstantID para identidade + estilo

## Como funciona
1. Escolha a imagem de referência (estilo, pose, rosto, composição desejada)
2. Configure o IP-Adapter (no ComfyUI, Forge ou via código Python)
3. Defina o weight: 0.5 = influência moderada, 0.8 = forte, 1.0 = máxima
4. Escreva o prompt textual complementar ao que a imagem fornece
5. Selecione o tipo de IP-Adapter:
   - Full: imagem completa como conditioning
   - Face: foca em características faciais
   - Plus: versão melhorada com mais detalhes
6. Gere a imagem — o estilo/composição da referência guia o resultado
7. Combinações avançadas:
   - IP-Adapter + ControlNet: controle de estilo + pose
   - IP-Adapter + InstantID: estilo + identidade facial
   - IP-Adapter (style) + IP-Adapter (face): estilo de uma imagem + rosto de outra
8. Para SDXL e Flux: use as variantes específicas do IP-Adapter para esses modelos
9. Salve workflows/comfigurações para reutilizar os mesmos combinations

## Ideias reutilizáveis para MakaiCode
- Image prompt as texture/style reference — similar a usar textura de referência no MakaiCode renderer
- Weight control as effect intensity — controle de influência similar a intensidade de efeitos no MakaiCode
- Multi-modal conditioning — MakaiCode pode ter múltiplas fontes de input condicionando o output
- Combined with ControlNet as constraint system — mesclar múltiplas restrições no MakaiCode
- Style transfer as effect pass — transferência de estilo como um pass no MakaiCode renderer
- Full-face variant as detail level control — similar a LOD de detalhes no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode como pipeline direto
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica à geração de texturas .tex
- Não se aplica ao training de modelos de IA
- Não se aplica à lógica de efeitos shader do MakaiCode