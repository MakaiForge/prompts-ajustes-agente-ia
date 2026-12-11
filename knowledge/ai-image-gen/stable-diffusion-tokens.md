# Como Entender os Tokens de IA

## Objetivo
Explicação dos conceitos fundamental de tokens em IA generativa (Stable Diffusion, Pony, FLUX) para entender como models processam prompts, quais tokens existem e por que certas palavras não funcionam como esperado.

## Conceitos-chave
- Token: menor unidade de texto que o modelo consegue processar — nem toda palavra é um token único
- Tokenization: processo de converter texto em tokens numéricos que o modelo entende
- BPE (Byte Pair Encoding): algoritmo de tokenização usado pela maioria dos modelos de IA
- Vocabulary: conjunto fixo de tokens que o modelo conhece — palavras fora do vocabulário são split em sub-tokens
- Embedding: vetor numérico que representa cada token no espaço semântico do modelo
- CLIP Text Encoder: encoder que transforma o prompt em embeddings que guiam a geração
- Shared vocabulary: modelos como Pony e SDXL compartilham vocabulário base — tokens que funcionam em um funcionam no outro
- Long prompt degradation: prompts muito longos diluem a atenção do modelo em cada token — mantenha conciso
- Token weight: `(token:1.5)` aumenta o peso de um token específico no embedding — sem peso = padrão 1.0
- Break token: `<break>` força o modelo a separar conceitos em sequência — útil para prompts complexos
- Token count limit: limitações práticas de tokens que o modelo processa eficientemente (geralmente 75 tokens para SD 1.5)

## Como funciona
1. Texto do prompt entra no CLIP text encoder
2. CLIP tokeniza o texto em IDs numéricos usando seu vocabulary treinado
3. Cada token ID é convertido em um embedding vetorial
4. Embeddings são concatenados e passados através do UNet como conditioning signal
5. UNet usa esses embeddings para guiar o denoising process — "desenhe X, não Y"
6. Tokens que o modelo nunca viu são representadas como UNK (unknown) token — menos eficazes
7. Tokens combinados com peso modificam a direção do prompt: `(term:2.0)` = duas vezes mais relevante
8. Prompt brevity: melhores resultados com prompts curtos e diretos (15-30 tokens ideais)
9. Comma separation: vírgulas agrupam conceitos — não precisa repetir palavras
10. BREAK token cria separação lógica entre conceitos independentes no prompt

## Ideias reutilizáveis para MakaiCode
- Token vocabulary as asset type system — similar a tipos de assets reconhecidos pelo MakaiCode
- Embedding as pipeline configuration — conceitos representados como vetores numéricos no MakaiCode
- Long prompt degradation as too many effect passes — excesso de passes causa conflitos como excesso de tokens
- Token weight as effect intensity — pesos são como multiplicadores de intensidade de efeitos no MakaiCode
- Break token as pipeline barrier — separação lógica de fases no pipeline de renderização

## O que NÃO se aplica
- Não se aplica ao renderer wgpu do MakaiCode
- Não se aplica à arquitetura de módulos do MakaiCode
- Não se aplica ao desktop integration
- Não se aplica ao training de modelos ou fine-tuning
- Não se aplica à geração de texturas .tex
- Não se aplica ao pipeline de efeitos shader (xray, bloom, etc.)
- Não se aplica às configurações de UI ou Electron