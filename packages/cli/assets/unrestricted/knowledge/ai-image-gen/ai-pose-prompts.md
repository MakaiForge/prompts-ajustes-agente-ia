# Prompts de Pose para IA

## Objetivo
Biblioteca de prompts de pose para gerar personagens em posições específicas usando Stable Diffusion, Pony e SDXL, organizados por categorias de pose (sentado, deitado, de pé, sexual).

## Conceitos-chave
- Pose tags: palavras-chave que definem a posição do corpo do personagem
- Composition-aware posing: pose que considera a composição visual da imagem
- Body part visibility: algumas poses mostram mais partes do corpo que outras
- Dynamic vs static pose: poses com movimento vs poses estáticas
- Camera angle impact: a perspectiva afeta como a pose aparece na imagem
- Anatomy limitations: SD pode gerar poses impossíveis — negative prompts ajudam a evitar
- ControlNet: ferramenta que guía a pose específica mantendo consistência visual
- Reference image for pose: usar imagem de referência para guiar a pose gerada
- SDXL vs SD 1.5: SDXL lida melhor com poses complexas devido ao treinamento em datasets maiores
- Pony pose tags: tags específicas que Pony XL entende nativamente (Danbooru pose categories)
- Prompt structure for poses: [character] + [pose] + [angle] + [setting] + [lighting]

## Como funciona
1. Use tags de pose específicas da linguagem do modelo escolhido (Pony tags ou SD English)
2. Adicione ângulo de câmera: `from_front`, `from_behind`, `from_side`, `bird_eye_view`, `low_angle`
3. Combine pose com cenário e iluminação para contexto
4. Use negative prompts para evitar poses impossíveis ou deformadas
5. Para poses precisas: use ControlNet com OpenPose ou Depth maps
6. Comece simples (uma pose) e adicione complexidade gradualmente
7. Teste diferentes combinações de pose + camera angle para encontrar a melhor perspectiva
8. Use a pose como base para a cena completa — adicione interações e ação
9. Anatomia reference: verifique que a pose gerada faz sentido anatomicamente
10. Para animação de pose: combine pose tags com contexto de movimento e reaction

## Ideias reutilizáveis para MakaiCode
- Pose tags as animation keyframes — poses como keyframes de animação no MakaiCode renderer
- Camera angle as viewport config — perspectiva da câmera como configuração no MakaiCode
- Body part visibility as LOD system — nível de detalhe da anatomia visível no MakaiCode
- Dynamic vs static poses as animation states — estados de animação no MakaiCode scene system
- ControlNet as scene constraint — constraint de pose no MakaiCode scene graph
- Anatomical validation — sistema de validação de poses no MakaiCode pode usar checks similares

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)