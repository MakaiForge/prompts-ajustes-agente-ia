# ControlNet Workflow

## Objetivo
Guia de workflow para usar ControlNet com Stable Diffusion, mantendo controle sobre pose, composição e estrutura da imagem enquanto permite liberdade criativa na estilização.

## Conceitos-chave
- ControlNet: neural network que adiciona condições externas ao processo de denoising
- Preprocessors: detectores de condições que processam a imagem de referência
- Zero convolution: camada 1x1 com pesos inicializados em zero que permite treino seguro
- Locked vs trainable copies: pesos do modelo copiados em duas versões para controle
- Multiple ControlNets: aplicar múltiplas condições simultaneamente
- Guess Mode: modo onde a condição guia composição sem prompt textual
- ControlNet types: pose (OpenPose), depth (MiDaS), canny edge, HED, normal map, lineart, scribble
- Strength (0.0-1.0): quanto do ControlNet influencia o resultado
- Starting control step / ending control step: em que step o ControlNet inicia e para de atuar
- VRAM efficient: ControlNet adiciona ~10% overhead de VRAM ao modelo original
- Combined with IP-Adapter e PuLID: ControlNet para pose + IP/PuLID para identidade

## Como funciona
1. Instale ControlNet como extensão no Forge/ComfyUI ou como nó custom no ComfyUI
2. Escolha o tipo de condição desejada:
   - **Pose**: use imagem com pose humana como referência → gera personagem na mesma pose
   - **Depth**: use mapa de profundidade → controla distância entre objetos/planos
   - **Canny**: use detector de bordas → controla contornos e estrutura
   - **Normal**: mapa de normais → controla direção das superfícies
   - **Lineart**: linhas de desenho → contorno simplificado
   - **Scribble**: esboço à mão livre → controle livre da forma
3. Forneça a imagem de referência
4. Configure a strength (0.5-0.8 recomendado para começar)
5. Configure starting/ending step (0-1, ex: 0.2-0.8)
6. Combine com IP-Adapter ou PuLID para identidade facial + pose
7. Gere e ajuste os parâmetros conforme necessário
8. Para múltiplos ControlNets: adicione nós/extensions adicionais e combine
9. Salve workflows com a combinação de ControlNets para reutilizar
10. Teste cada ControlNet isoladamente antes de combinar

## Ideias reutilizáveis para MakaiCode
- Preprocessor as input transformation — estágio de pré-processamento no MakaiCode renderer
- Strength as effect weight — peso de efeito similar à intensidade no MakaiCode
- Starting/ending step as effect range — intervalo de aplicação de efeito no MakaiCode
- Multiple conditions as multi-input system — múltiplas entradas de condição no MakaiCode
- Locked copy as base assets — assets base protegidos no MakaiCode (similar a locked copy)
- Guess mode as fallback rendering — render de fallback quando input é insuficiente
- Combined with IP-Adapter as multi-constraint — múltiplas restrições no MakaiCode

## O que NÃO se aplica ao MakaiCode Wallpaper Engine
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electron do MakaiCode Wallpaper Engine