# Prompts Sex [gender] para NovelAI

## Objetivo
Biblioteca de prompts sexuais para personagens femininas em NovelAI, organizado por posições, atitudes e configurações de geração para obter resultados consistentes e de alta qualidade.

## Conceitos-chave
- NovelAI: modelo de IA de geração de imagens focado em anime de alta qualidade (Anime v3 v3, Anime v3 alpha, etc.)
- Prompt structure: NovelAI usa um formato de prompt diferente do Stable Diffusion
- Position tags: tags que definem a posição/pose sexual da personagem
- Reaction tags: tags que descrevem a expressão facial/corporal da reação
- Attribute tags: tags adicionais que modificam a cena (lighting, camera angle, outfit state)
- NovelAI tag hierarchy: tags possuem uma hierarquia de precedência que afeta o resultado
- Quality tags para NovelAI: `masterpiece, best quality, very aesthetic, absurdres` são essenciais
- Outfit state: tags que descrevem o estado da roupa (partially removed, lifted, lifted skirt)
- Camera angle: perspectiva da câmera que afeta o resultado visual
- Lighting: iluminação que define o tom e atmosfera da cena
- Negative prompt para NovelAI: diferente do SD, NovelAI responde melhor a negative prompts específicos
- Underscore format: NovelAI usa underscores para tags compostas (e.g., `spread_legs`, `from_behind`)

## Como funciona
1. Comece com tags de qualidade: `masterpiece, best quality, very aesthetic, absurdres`
2. Adicione a personagem e atributos base: `1girl, long_hair, blue_eyes, school_uniform`
3. Adicione tags de posição: `spread_legs, from_behind, doggy_style` — escolha a posição desejada
4. Adicione tags de reação: `pleased, moaning, looking_behind` — descreva a reação da personagem
5. Modifique o outfit state: `skirt_lifted, bra_exposed, wet` — conforme a cena
6. Configure a perspectiva e iluminação: `from_behind, studio_lighting`
7. Use negative prompt adequado para NovelAI
8. Ajuste CFG scale (7-10) e steps (25-35) para NovelAI
9. Gere e refine — NovelAI responde bem a pequenos ajustes nos tags
10. Use `,` para separar tags na maioria dos casos; espaços geralmente não funcionam em tags compostas

## Ideias reutilizáveis para MakaiCode
- Tag hierarchy as effect priority system — similar a prioridades de efeitos no MakaiCode renderer
- Position tags as animation keyframes — posições como keyframes de animação no MakaiCode
- Reaction tags as secondary animation overlays — reações como overlays de animação
- Outfit state as material property — estado da roupa como propriedade de material no MakaiCode
- Camera angle as viewport config — perspectiva da câmera como configuração do viewport no MakaiCode
- Quality tags as base render settings — qualidade mínima como config padrão de renderização
- Underscore format for compound terms — similar a naming conventions de assets no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)