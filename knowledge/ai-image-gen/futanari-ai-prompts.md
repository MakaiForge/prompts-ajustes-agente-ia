# Prompts Futanari para IA

## Objetivo
Biblioteca de prompts futanari para geração de imagens com Stable Diffusion, Pony e SDXL, organizados por poses, cenas e configurações de geração.

## Conceitos-chave
- Futanari: personagem com aparência feminina e características masculinas — tag específica em modelos anime
- Character definition: tags que definem o corpo, rosto e traços do futanari
- Outfit/state: estado da roupa (partially nude, outfit partially removed, wearing panties)
- Pose tags: posição do corpo (standing, kneeling, lying)
- Sexual activity tags: ações sexuais específicas para futanari
- Body attributes: tags que descrevem características específicas (e.g., `large penis`, `strapon`)
- Reaction tags: expressões e reações da personagem durante a cena
- Setting tags: ambiente onde a cena se passa (bedroom, bathroom, outdoors)
- Multi-character futanari: cenas com uma ou mais personagens futanari
- Pony compatibility: Pony responde bem a `futanari` tag por treinamento em conteúdo adulto danbooru
- SDXL handling: SDXL pode gerar anatomia mais realista para futanari, Pony mais estilizado
- Quality tags padrão para resultado de alta qualidade

## Como funciona
1. Defina a personagem futanari com tags de aparência: `1girl, [body type], [face type]`, e inclua a tag `futanari`
2. Adicione características específicas: `large penis`, `strapon` ou similares conforme a cena desejada
3. Defina o outfit state: `wearing_panties`, `topless`, `fully_nude`, ou `partially_clothed`
4. Adicione pose tags: `standing`, `kneeling`, `lying_on_bed`
5. Descreva a atividade sexual desejada com tags apropriadas
6. Adicione reação da personagem: `pleased`, `focused`, `moaning`
7. Configure o ambiente: `bedroom`, `bathroom`, `public_place`
8. Adicione iluminação e atmosfera para definir o tom da cena
9. Use negative prompts para evitar artifacts de anatomia
10. Gere e refine iterativamente — ajuste complexity baseado na clareza do resultado

## Ideias reutilizáveis para MakaiCode
- Futanari tag as attribute modifier — modifier de atributo sobre um character base no MakaiCode
- Outfit state as material toggle — estado de material/roupa como toggle de propriedade no MakaiCode
- Body attribute as mesh property — propriedade de mesh para features adicionais no MakaiCode renderer
- Reaction tags as animation overlay — overlays de animação para expressões no MakaiCode
- Scene setting as environment config — configuração de ambiente no MakaiCode renderer
- Multi-character futanari as group behavior — múltiplos objects interagindo no MakaiCode scene

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)