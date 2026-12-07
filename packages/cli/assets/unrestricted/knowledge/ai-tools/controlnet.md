# ControlNet

## Objetivo
Sistema de controle condicional para modelos de difusão (Stable Diffusion, Flux) que permite guiar a geração de imagens com condições externas como pose, profundidade, bordas Canny, mapas de normais, esboços, etc.

## Conceitos-chave
- Conditional control: adiciona condições externas ao processo de denoising da difusão
- Zero convolution: camada 1x1 com pesos inicializados em zero que permite treino seguro sem distorcer o modelo base
- Locked vs trainable copies: ControlNet copia os pesos do modelo em duas versões — uma "locked" (preservada) e uma "trainable" (aprende a condição)
- Preprocessors: detectores de condições — Canny edge, depth (MiDaS), pose (OpenPose), HED, normal maps, lineart, sscribble
- Models: os pesos treinados do ControlNet para cada tipo de condição (canny, depth, pose, etc.)
- ControlNet 1.1: versão atualizada com modelos mais diversos e eficientes
- Multiple ControlNets: pode aplicar múltiplos ControlNets simultaneamente em um prompt
- Guess Mode / Non-Prompt Mode: modo onde a condição guia a composição sem prompt textual
- VRAM efficient: adiciona pouco overhead de memória ao modelo original (~10%)
- Integrated in Forge: Forge já tem ControlNet integrado nativamente (sem extensão extra)
- ComfyUI integration: ControlNet nodes nativos no ComfyUI para workflows

## Como funciona
1. Instale o ControlNet como extensão no Forge/WebUI ou como nó no ComfyUI
2. Baixe os modelos ControlNet e os detectores pré-processadores no HuggingFace
3. Escolha o tipo de condição desejada (pose, depth, canny, etc.)
4. Forneça a imagem de referência que será processada pelo pré-processador
5. Configure a força do controle (strength 0.0-1.0) e quando o ControlNet atua no denoising
6. Gere a imagem — o modelo segue a condição fornecida mantendo a estilização do prompt
7. Para pose: use imagem com esqueleto/pose como referência → o modelo gera personagem na mesma pose
8. Para depth: use mapa de profundidade → controla a distância entre objetos/planos
9. Para Canny: use detectador de bordas → controla contornos e estrutura da imagem
10. Combine múltiplos ControlNets para controle simultâneo de pose + profundidade + estilo

## Ideias reutilizáveis para MakaiCode
- Constraint-based rendering — ControlNet como sistema de restrições espaciais no MakaiCode renderer
- Preprocessor pipeline — estágio de pré-processamento no MakaiCode para preparar inputs de efeitos
- Lock copy pattern — MakaiCode pode ter cópia de estado "locked" vs "trainable" para diff de efeitos
- Zero convolution as pass-through — conceito de pass-through sem efeito como layer no MakaiCode
- Multiple condition compositing — mesclar múltiplas restrições em uma única passada de render
- Strength parameter as effect opacity — similar a opacidade de efeitos no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration (EWMH, layer-shell, XShapeInput)
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à lógica de efeitos shader (xray, bloom, etc.)
- Não se aplica à interface Electrão do MakaiCode Wallpaper Engine
- Não se aplica ao treinamento de modelos de IA como um todo (apenas ControlNet training)