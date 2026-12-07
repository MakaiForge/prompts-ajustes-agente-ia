# Prompts de Public Exposure para IA

## Objetivo
Biblioteca de prompts de public exposure (exposição pública) para geração de imagens com Stable Diffusion, Pony e SDXL, organizados por cenário e estilo.

## Conceitos-chave
- Public exposure: prompts que descrevem situações onde personagens estão expostos em público
- Scenario tags: tags que definem o cenário de exposição (school, mall, street, beach, bathroom)
- Reaction tags: tags que descrevem a reação da personagem ou das pessoas ao redor (embarrassed, surprised, indifferent)
- Clothing modifier: tags que descrevem o estado da roupa (partially removed, lifted, undone)
- Setting modifiers: iluminação e ambiente que influenciam o tom da cena (bright daylight, dim lighting, crowded)
- Perspective: ponto de vista da câmera (from behind, looking up, POV, wide shot)
- SDXL handling: SDXL é mais conservador com public exposure — pode precisar de ajustes no prompt
- Negative prompt para public scenes: excluir crowds, blur, low quality quando quer foco na personagem
- Prompt balance: equilibrar entre descrição do cenário e foco no personagem — muito cenário dilui o efeito

## Como funciona
1. Escolha o cenário: escolha as tags de localização (e.g., school hallway, public beach, crowded mall)
2. Defina o estado de exposição: adicione tags sobre o nível de exposição da personagem
3. Adicione reação do ambiente: tags sobre como o público ao redor reage
4. Configure a perspectiva: defina o ângulo de câmera desejado
5. Adicione iluminação e atmosfera: iluminação para definir o tom da cena
6. Combine com negative prompts apropriados para o cenário
7. Ajuste CFG scale (7-11) para equilibrar entre precisão do prompt e criatividade do modelo
8. Gere e refine: se o resultado não refletir o cenário desejado, ajuste os tags de cenário ou reação

## Ideias reutilizáveis para MakaiCode
- Scenario tags as environment system — similar a ambientes de renderização no MakaiCode
- Reaction tags as secondary effects — similar a secondary effects/overlays na pipeline de renderização
- Perspective as camera config — câmera perspective como config no renderer do MakaiCode
- Prompt balance as render pass weighting — similar a weighting de render passes no MakaiCode effect graph
- Setting modifiers as lighting/scene config — similar a configuração de iluminação e ambiente no MakaiCode
- Negative prompt for crowd exclusion — similar a excluir objetos indesejados da renderização

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)