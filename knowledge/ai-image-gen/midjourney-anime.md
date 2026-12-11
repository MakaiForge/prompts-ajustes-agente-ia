# Midjourney com Niji para Anime Hentai

## Objetivo
Guia de prompts e configurações para usar a versão Niji do Midjourney na geração de imagens anime NSFW, cobrindo parâmetros de estilo, técnicas de prompt e exemplos práticos de prompts para diferentes cenas.

## Conceitos-chave
- Niji: modo de estilo anime dedicado dentro do Midjourney (versão Niji 5 e Niji 6)
- /niji 6: comando para ativar o modo Niji 6 no Discord do Midjourney
- Prompts para anime: estrutura de prompt otimizada para características anime (eyes, hair, expression, outfit)
- Parâmetros de estilo: `--niji 6`, `--style scenic`, `--niji 6 --style scenic` para paisagens anime
- Niji 6 vs Niji 5: Niji 6 tem melhor anatomia e consistência de personagens
- NSFW em Midjourney: Midjourney não permite explicitamente conteúdo explícito em promps diretos; requires indirection (indirect techniques)
- Prompt structure: [subject] [action] [setting] [style modifiers] [parameters]
- Negative prompts: `--no` parameter para excluir elementos indesejados
- Quality parameter: `--q 2` para maior detalhamento
- Aspect ratio: `--ar 2:3` para retrato, `--ar 3:2` para paisagem
- Character reference: `--cref` para manter consistência de personagem entre gerações

## Como funciona
1. Acesse Discord do Midjourney ou use a interface web
2. Ative Niji 6 com `/niji 6` nas configurações do bot
3. Estruture o prompt: sujeito → pose → cenário → estilo → parâmetros
4. Use `--niji 6` no final do prompt para forçar o modo anime
5. Adicione `--no` para elementos que deseja evitar
6. Use `--ar` para definir proporção da imagem
7. Use `--q 2` para maior qualidade de detalhes
8. Use `--cref` com URL de personagem para consistência entre gerações
9. Refine prompts iterativamente — comece simples, adicione complexidade gradualmente
10. Para conteúdo NSFW: use referências visuais indiretas e descrições sensoriais ao invés de termos explícitos

## Ideias reutilizáveis para MakaiCode
- Niji style switching como conceito de "render mode" — MakaiCode poderia ter diferentes presets de visual
- Character reference consistency — similar a mantendo coerência visual entre frames no MakaiCode renderer
- Parameter system (--ar, --q, --niji) — paralelo a config flags do MakaiCode CLI
- Iterative refinement as a workflow — similar ao pipeline de ajustes de preview no MakaiCode
- Negative exclusion (--no) — conceito de excluir features undesired em outputs de renderização

## O que NÃO se aplica
- Não se aplica ao sistema de efeitos atuais do MakaiCode
- Não se aplica ao compilador de shaders GLSL→WGSL
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica à geração de vídeos ou animações
- Não se aplica ao treinamento de LoRAs ou modelos próprios
- Não se aplica ao pipeline de conversão de texturas .tex