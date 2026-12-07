# Prompts Blowjob para NovelAI

## Objetivo
Biblioteca de prompts blowjob para personagens em NovelAI, organizados por posições, atitudes e configurações de geração para obter resultados consistentes e de alta qualidade.

## Conceitos-chave
- NovelAI: modelo de IA de geração de imagens focado em anime de alta qualidade (Anime v3, Anime v3 alpha)
- Prompt structure: NovelAI usa formato de prompt com underscores para termos compostos
- Blowjob tags: tags específicas para descrever a posição (e.g., `blowjob`, `deepthroat`, `face_sitting`)
- Position tags: termos adicionais que definem a posição física precisa
- Reaction tags: expressões e reações da personagem (e.g., `pleased`, `gagged`, `moaning`)
- Attribute tags: tags que modificam a cena (e.g., `saliva`, `wet`, `hair_playing`, `tits_in_way`)
- Outfit state: estado da roupa relevante para a cena
- Camera angle: perspectiva que define o ponto de vista
- NovelAI quality tags: `masterpiece, best quality, very aesthetic, absurdres` como prefixo obrigatório
- Underscore format: NovelAI requer underscores em termos compostos
- Negative prompts para novelai: específicos para evitar artifacts em cenas NSFW
- CFG scale: 7-10 para NovelAI
- Steps: 25-35 para NovelAI

## Como funciona
1. Comece com tags de qualidade: `masterpiece, best quality, very aesthetic, absurdres`
2. Defina a personagem: `1girl, long_hair, [attributeos]`, ajuste conforme a cena
3. Adicione tags de posição relacionadas à ação principal e adicione contexto corporal
4. Adicione tags de reação e atitude da personagem
5. Adicione detalhes relevantes como `saliva`, `wet`, interações com o ambiente
6. Configure o outfit state relevante para a cena
7. Defina o camera angle (e.g., `from_front`, `from_below`, `profile`)
8. Adicione iluminação e atmosfera adequadas
9. Use negative prompt específico para NovelAI
10. Gere e refine iterativamente para melhorar a consistência e qualidade

## Ideias reutilizáveis para MakaiCode
- Reaction tags as secondary effect overlays — overlay de reações como effects no MakaiCode renderer
- Position + action tags as animation states — estado de animação no MakaiCode
- Attribute tags as contextual modifiers — modificadores de contexto em efeitos do MakaiCode
- Camera angle as viewport configuration — perspectiva da câmera como config no MakaiCode renderer
- Outfit state as material property — estado de materiais como propriedade no MakaiCode
- Quality tags as baseline render config — configuração mínima de qualidade no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)