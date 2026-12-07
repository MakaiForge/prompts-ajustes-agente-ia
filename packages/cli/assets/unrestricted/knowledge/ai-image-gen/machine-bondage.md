# Prompts de Máquina e Bondage para IA

## Objetivo
Biblioteca de prompts de machine bondage para geração de imagens com Stable Diffusion, Pony e SDXL, organizados por tipo de restrição e configurações de geração para resultados consistentes.

## Conceitos-chave
- Machine bondage: prompts que descrevem personagens amarradas ou restringidas com máquinas/equipment
- Restraint tags: tags que definem o tipo de restrição (ropes, chains, cuffs, straitjacket)
- Machine tags: tags que adicionam elementos mecânicos à cena (machine, device, robot, contraption)
- Position tags: posição da personagem enquanto restrita (suspended, tied down, standing)
- Reaction tags: como a personagem reage à restrição
- Setting tags: onde a cena de bondage acontece (dungeon, lab, bedroom, warehouse)
- Mood/atmosphere: iluminação e atmosfera que definem o tom da cena
- Tension: tags que criam sensação de tensão e vulnerabilidade — não excessivamente forçadas na composição da imagem
- SDXL: pode gerar bondage scenes com mais detalhamento mecânico que SD 1.5
- Pony: responde bem a tags de posição e equipamento, menos a mood/atmosphere
- Negative prompts importantes: excluir accidental harm, broken restraints, bad anatomy, extra limbs

## Como funciona
1. Comece com a personagem e atributos base: `1girl, [description]`
2. Adicione tags de restrição: `ropes`, `chains`, `cuffs`, ou combinação
3. Adicione tags de máquina/equipamento se aplicável: `machine`, `device`, `contraption`
4. Defina a posição: `suspended`, `tied_to_wall`, `on_ground`, `standing_restrained`
5. Adicione reação da personagem: `struggling`, `resigned`, `pleaded`
6. Configure o setting: `dungeon`, `lab`, `dark_room`, `industrial`
7. Adicione mood e iluminação: `dramatic_lighting`, `cold_light`, `shadows`
8. Use negative prompts para evitar artifacts de restrição deformada
9. Ajuste CFG scale (7-10) — valores moderados funcionam melhor para bondage scenes
10. Gere e refine iterativamente — ajuste a complexidade das tags se o modelo não reconhecer tudo

## Ideias reutilizáveis para MakaiCode
- Restraint tags as constraint system — similar a constraint systems na física do MakaiCode renderer
- Machine tags as environment objects — objetos de cenário como objects na scene graph do MakaiCode
- Position + reaction as state combination — estado de um object no MakaiCode como combo de posição + animação
- Setting tags as environment config — configuração de ambiente no MakaiCode renderer
- Mood/atmosphere as lighting config — configuração de iluminação e atmosfera no MakaiCode
- Negative prompts as constraint exclusion — excluir certos patterns como constraint violations no MakaiCode

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos de IA
- Não se aplica à conversão de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)