# InstantID — Preservação de Identidade Facial Zero-Shot

## Objetivo
Método de preservar a identidade facial de uma pessoa em imagens geradas por IA usando apenas uma única foto de referência, sem necessidade de treinamento adicional (zero-shot).

## Conceitos-chave
- Zero-shot: não requer treinamento — usa apenas uma foto de referência
- ID embedding: vetor que representa a identidade facial extraída da foto de referência
- Tuning-free: método não requer fine-tuning do modelo base — funciona out-of-the-box
- Single image: basta uma única foto para preservar o rosto
- Face restoration: melhora a qualidade e consistência do rosto gerado
- IP-Adapter + InstantID: pode ser combinado com IP-Adapter para controle adicional de estilo
- ControlNet integration: funciona com ControlNet para controlar pose e composição além da identidade
- SDXL compatible: funciona com modelos SDXL e Flux
- Diffusers integration: pipeline integrado na biblioteca HuggingFace Diffusers
- LCM acceleration: suporte a geração acelerada com LCM (Latent Consistency Model)
- Multi-ControlNet: pode combinar identidade com outras condições (pose, depth) simultaneamente

## Como funciona
1. Forneça uma foto de referência da pessoa (rosto frontal claro funciona melhor)
2. Extraia o ID embedding usando o modelo InstantID (baseado em InsightFace)
3. Carregue o checkpoint SDXL ou Flux junto com InstantID weights
4. Escreva o prompt descrevendo a cena/pose desejada
5. Configure parâmetros: strength do ID (0.5-1.0), CFG, steps
6. Gere a imagem — o rosto será consistente com a foto de referência
7. Combine com ControlNet para controle de pose e composição
8. Combine com IP-Adapter para controlar estilo/estética adicional
9. Use LCM para geração mais rápida (menos steps, mantendo qualidade)
10. O pipeline está disponível tanto via ComfyUI quanto via Forge/WebUI e via código Python

## Ideias reutilizáveis para MakaiCode
- Identity embedding as asset ID — conceitos de ID de identidade para assets únicos no MakaiCode
- Zero-shot as default behavior — MakaiCode pode ter assets que funcionam por padrão sem configuração extra
- Single reference image as texture source — similar a usar uma textura de referência no MakaiCode
- Face restoration as post-process pass — etapa de restauração após renderização no MakaiCode
- Multi-condition compositing — mesclar identidade + pose + estilo em um pipeline do MakaiCode
- LCM acceleration as temporal supersampling — aceleração de preview mantendo qualidade

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode como pipeline direto
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica à geração de texturas .tex
- Não se aplica ao training de modelos de IA como um todo