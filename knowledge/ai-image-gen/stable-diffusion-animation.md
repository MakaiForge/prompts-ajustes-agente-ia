# Como Usar Stable Diffusion para Animação

## Objetivo
Guia de como usar o Stable Diffusion para gerar animações, utilizando AnimateDiff e outras techniques para criar loops de vídeo a partir de prompts textuais ou imagens estáticas.

## Conceitos-chave
- AnimateDiff: extensão para Stable Diffusion que gera sequências de frames animados
- Motion module: módulo de motion treinado que dita como os frames se movem entre si
- Loops: animações que repetem seamless — essencial para wallpapers animados
- Frame interpolation: gerar mais frames entre os existentes para suavizar o movimento
- Context length: número de frames processados simultaneamente pela rede (limitado por VRAM)
- ControlNet: guia de motion que controla o movimento mantendo a consistência visual
- IP-Adapter: adapter de referência mantém consistência de personagem/motivo entre frames
- Deforum: extension que cria morphing animations baseadas em prompts de camera movement
- Video length: número total de frames gerados (8-16 típico para AnimateDiff, mais com context long)
- fps: frame rate de saída (8fps nativo, 16fps interpolado, 32fps com interpolação dupla)
- Latent video: geração no espaço latente para economizar VRAM — processa frames como latent sequences
- CFG scale animation: CFG pode variar frame a frame para criar transições mais interessantes

## Como funciona
1. Instale AnimateDiff e ControlNet no ComfyUI ou Automatic1111
2. Escolha um motion module (ccmixer, mm_sd_v15, etc.) — define o tipo de movimento
3. Configure o context length baseado na VRAM disponível (4-16 frames para GPUs com 8-24GB)
4. Escreva o prompt descrecendo a cena e o movimento desejado
5. Use negative prompt para evitar artifacts de movimento
6. Configure fps de saída e ative interpolation se quiser fps maior
7. Para loops seamless: certifique-se de que o frame inicial e final têm boa transição
8. Use Deforum para morphing animations com camera movement keyframes
9. Use ControlNet com pose sequences para personagens animados
10. Use IP-Adapter com uma imagem de referência para manter consistência de personagem
11. Gere os frames e salve como sequence de imagens ou GIF diretamente
12. Para video wallpapers: combine com ffmpeg para gerar MP4

## Ideias reutilizáveis para MakaiCode
- Motion module as effect pass — conceito de módulos de motion como efeitos no MakaiCode renderer
- ControlNet as scene constraint — análogo a constraint systems no pipeline de renderização
- Context length as memory budget limit — similar ao budget de VRAM no MakaiCode renderer
- Smooth looping as seamless wallpaper — requisito central para wallpapers do MakaiCode
- Frame interpolation as temporal supersampling — similar a anti-aliasing temporal no renderer
- IP-Adapter as texture reference — similar a manter consistência de assets entre frames
- Camera movement keyframes como animação de câmera no renderer do MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu atual do MakaiCode (não tem pipeline de vídeo ainda)
- Não se aplica à conversão de texturas .tex
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode desktop integration
- Não se aplica ao training de modelos de IA