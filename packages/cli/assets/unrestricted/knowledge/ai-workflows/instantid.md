# InstantID Workflow

## Objetivo
Guia de workflow para usar InstantID — método zero-shot de preservação de identidade facial — para gerar imagens com o mesmo rosto de uma foto de referência sem necessidade de treinamento adicional.

## Conceitos-chave
- Zero-shot: não requer treinamento — funciona imediatamente com uma foto
- ID embedding: vetor de identidade facial extraído da foto de referência
- Single image: basta uma foto frontal clara da pessoa
- Tuning-free: não altera o modelo base — funciona out-of-the-box
- InsightFace: modelo de reconhecimento facial usado para extrair o embedding
- Combined with ControlNet: mantém pose e composição controladas
- Combined with IP-Adapter: adiciona controle de estilo além da identidade
- SDXL compatible: funciona com modelos SDXL e Flux
- LCM acceleration: geração acelerada mantendo qualidade (menos steps)
- Multi-ControlNet: identidade + pose + profundidade simultaneamente
- Diffusers pipeline: integrado na biblioteca HuggingFace Diffusers

## Como funciona
1. Forneça uma foto de referência do rosto (frontal, boa iluminação)
2. Extraia o ID embedding com InsightFace
3. Carregue o checkpoint SDXL ou Flux com InstantID weights
4. Escreva o prompt descrevendo a cena/pose desejada
5. Configure o strength do ID (0.5-1.0, comece com 0.7)
6. Combine com ControlNet se quiser controlar pose/composição
7. Combine com IP-Adapter se quiser controlar estilo
8. Configure CFG (7-10) e steps (25-35)
9. Gere a imagem — o rosto será consistente com a foto de referência
10. Se o rosto não corresponder, ajuste o strength do ID (aumentar para mais consistência)
11. Se o resultado estiver muito rígido, reduza o strength e/ou combine com interpolação
12. Use LCM para geração mais rápida se qualidade for aceitável
13. Salve workflows com a combinação de métodos para reutilizar

## Ideias reutilizáveis para MakaiCode
- ID embedding as asset identity — identidade de asset no MakaiCode scene graph
- Zero-shot as default behavior — assets do MakaiCode funcionam por padrão
- Combined with ControlNet as multi-constraint — múltiplas restrições no MakaiCode renderer
- LCM acceleration as preview mode — modo de preview rápido no MakaiCode
- InsightFace as input processor — processador de input no pipeline do MakaiCode
- Identity consistency check as quality validation — validação de consistência no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine