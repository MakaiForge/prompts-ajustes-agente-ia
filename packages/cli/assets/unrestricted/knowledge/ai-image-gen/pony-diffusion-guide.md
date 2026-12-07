# Guia de Prompting para Pony Diffusion

## Objetivo
Guia de prompting específico para Pony Diffusion (Pony XL, v5, v6), modelo de anime treinado no Danbooru que exige tags específicas em vez de prompts descritivos tradicionais.

## Conceitos-chave
- Pony Diffusion: modelo de anime treinado no Danbooru que usa tags como sistema de linguagem
- Danbooru tags: tags organizadas em grupos que Pony entende nativamente — não prompts em inglês natural
- Trigger word: palavra que ativa um style ou concepto específico no Pony (ex: `v5`, `ponyxl`)
- Tag groups: categorias como `character`, `hair`, `eyes`, `clothing`, `pose`, `setting`
- Tag weight: `(tag:1.3)` aumenta força de uma tag específica
- SDXL-based: Pony XL usa arquitetura SDXL, requer prompts compatíveis com SDXL
- V5 vs V6 vs PonyXL: diferentes versões com qualidade e compatibilidade diferentes
- Prompt structure: tag, tag, tag — lista de tags separadas por vírgula sem frases completas
- Quality tags em Pony: `masterpiece`, `best quality`, `very aesthetic`, `absurdres` substituem negative prompts de qualidade

## Como funciona
1. Use tags do Danbooru como linguagem de prompting (não frases em inglês)
2. Comece o prompt com tags de qualidade: `masterpiece, best quality, very aesthetic, absurdres`
3. Adicione tags de personagem, cabelo, olhos, roupa em ordem de importância
4. Termine com tags de cenário e iluminação
5. Use `rating:safe`, `rating:questionable`, `rating:explicit` para controlar conteúdo
6. Use `(tag:1.3)` para enfatizar características importantes
7. Adicione tags de sexo apenas no final do prompt, em ordem de hierarquia
8. Use `rating:explicit` apenas para conteúdo explícito
9. Evite negative prompts para qualidade — o Pony já entende a hierarquia de qualidade pelas tags
10. Exemplo: `masterpiece, best quality, 1girl, short hair, blue eyes, maid uniform, sitting on bed, bedroom, rating:explicit`

## Ideias reutilizáveis para MakaiCode
- Tag-based language as DSL (Domain Specific Language) — MakaiCode poderia usar DSL para configuração de scenes
- Rating system as content filter — aplicável a controle de quais assets podem ser renderizados
- Tag weight system as effect priority — similar a pesos de efeitos no effect graph do MakaiCode
- Quality tags as base configuration — tags de qualidade como default config em pipelines do MakaiCode
- Hierarchical tags as scene composition — tags em ordem de importância como hierarquia de render passes

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos ou fine-tuning
- Não se aplica à conversão de texturas .tex
- Não se aplica à lógica de efeitos shader (xray, bloom, etc.)