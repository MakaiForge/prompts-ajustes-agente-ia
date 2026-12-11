# Grupos de Tags Danbooru para Geração de IA

## Objetivo
Fornecer referências visuais dos grupos de tags Danbooru que afetam a geração de IA, organizados por categoria (corpo, cabelo, vestuário, composição, sexo, mundo) para ajudar na criação de prompts precisos para Stable Diffusion, Pony e Illustrious.

## Conceitos-chave
- Danbooru: maior imageboard de anime do mundo, com todas as imagens de treinamento dos modelos Pony e Illustrious
- Tags: palavras-chave que descrevem características visuais (ex: `large_breasts`, `red_hair`, `fellatio`)
- Quantidade de imagens por tag indica força da tag: ≥1k imagens = reconhecível, ≥3k = alta precisão
- Underscores vs espaços: não há diferença em prompts (`large_breasts` = `large breasts`)
- Grupos de tags: categorias organizadas no Danbooru que agrupam tags relacionadas
- Subtags: tags dentro de um grupo que refinam o conceito (ex: `breasts_tags` contém tamanhos, visibilidade, etc.)
- Personagem tags: use nomes exatos como aparecem no Danbooru (`yor_briar` funciona, `yori briar` não)

## Como funciona
1. Acesse [danbooru.donmai.us/wiki_pages/tag_groups](https://danbooru.donmai.us/wiki_pages/tag_groups)
2. Navegue pelos grupos relevantes para o resultado desejado
3. Clique em uma tag para ver imagens de exemplo e entender o visual real
4. Copie a tag exata (com underscores) para o prompt
5. Para personagens: use o nome exato do Danbooru para melhores resultados
6. Combine tags de múltiplos grupos para compor prompts complexos
7. Quantidade mínima recomendada: 1k imagens para reconhecimento básico, 3k+ para alta precisão

## Ideias reutilizáveis para MakaiCode
- Sistema de tags com intensidade proporcional à frequência de treinamento — aplicável como sistema de weighting de módulos no MakaiCode
- Categorização hierárquica de tags (grupo → subtag) adaptável como sistema de categorização de efeitos/passes no MakaiCode
- Quantidade de imagens como métrica de confiabilidade — conceito aplicável ao system de confiança de módulos no MakaiCode
- Personagem-specific naming como verificação de identidade — útil para identificação de assets únicos no MakaiCode
- Tag combination for complex composition — modelo para composição de efeitos em camadas no renderer

## O que NÃO se aplica
- Não se aplica ao rendering de wallpapers no MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao training de modelos de IA
- Não se aplica à implementação do renderer wgpu
- Não se aplica ao desktop integration
- Não se aplica à conversão de texturas .tex