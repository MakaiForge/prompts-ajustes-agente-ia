# Prompt Transformation — Alteração de Prompt Durante a Geração

## O que é
Técnica que permite alterar o conteúdo do prompt **em tempo real durante a geração**, em um passo específico do processo de diffução. Permite corrigir erros que são detectados durante ou logo após o preview.

## Sintaxe
A sintaxe usa colchetes `[]` com a seguinte estrutura:

```
[CONTEÚDO_ANTES : CONTEÚDE_DEPOIS : PASSO]
```

### Formato completo
```
[A : B : N]
```
| Elemento | Significado |
|----------|-------------|
| `A` | O que está ativo ANTES do passo N |
| `B` | O que substitui A a PARTIR do passo N |
| `N` | Em qual step a mudança ocorre (0 = início, máximo = final) |

### Formatos abreviados
| Sintaxe | Significado |
|---------|-------------|
| `[A : N]` | Adiciona A a partir do passo N |
| `[A : : N]` | Remove A a partir do passo N |
| `[A \| B]` | Alterna entre A e B a cada step |

## Exemplos Práticos (do Reddit + r/StableDiffusion)

### Exemplo 1: Mudança de cor de roupa no passo 10
```
photo portrait of a man in a suit, [dark blue : red] suit, in the street
```
Ou com passo específico:
```
photo portrait of a man in a suit, [dark blue : red : 10] suit, in the street
```

### Exemplo 2: Adicionar galáxia no passo 15
```
photo of a woman, [ : galaxy with supernova:1.2 : 15] portrait, studio lighting
```

### Exemplo 3: Remover elemento ruim no passo 8
```
[extra_fingers : : 8] beautiful hands, masterpiece, best quality
```

### Exemplo 4: Alternar entre estilos a cada step
```
[realistic : watercolor : 5] alternating art style
```

## Como Funciona Tecnicamente
- Stable Diffusion processa o prompt ao longo de N steps de denoising
- O prompt é avaliado em cada step, mas elementos adicionados no início têm MAIS influência
- Elementos adicionados no final (steps altos) têm MENOS influência mas ainda afetam
- O `: N` permite precisar EXATAMENTE quando a mudança entra em vigor

## Aplicação no Pipeline de Batch (Proposta)
Quando o preview com WD14 detecta um erro, o sistema pode regenerar com a mesma seed mas adicionando um prompt transformation para corrigir o problema automaticamente (antes de gastar 35+ steps com ADetailer):

### Fluxo Proposto
```
1. Gerar preview 8 steps
2. WD14 check detecta "extra_fingers" no passo 5
3. System detecta: "mãos ruins detectadas" → aplica correção automática
4. Opções de correção automática:
   a. Regenerar com negative prompt reforçado (mais agressivo)
   b. Regenerar com prompt transformation [hands : perfect_hands : 5]
   c. Regenerar com seed diferente
   d. Aplicar ADetailer de mãos já no preview (denoise alto)
5. Se still fail → skip, tentar próxima seed
```

## Limitações Conhecidas
| Limitação | Descrição |
|-----------|-----------|
| Previsão | Você precisa saber ANTES o que pode dar errado e especificar a correção |
| Passo N | Escolher o passo certo é trial and error — não existe fórmula precisa |
| Weight | `:1.2` funciona como emphasis mas o modelo pode ignorar se o step for muito tardio |
| Prompt length | Muitas transformations tornam o prompt ilegível e confuso para o CLIP |
| Sem detecção automática | O sistema não "sabe" sozinho que precisa mudar — precisa de detecção externa (WD14, ADetailer) |

## Dicas da Comunidade
- **Step baixo (1-5)**: muda silhueta e composição global
- **Step médio (6-15)**: adiciona detalhes e corrige proporções
- **Step alto (16+)**: muda detalhes finos (texturas, acessórios) — pouco impacto
- **Regra geral**: change early for structure, late for details
- **Weight**: use `(element:1.2)` para emphasis na parte B, sem weight funciona em 1.0

## Diferença entre Prompt Transformation e Positive Prompt
| Transformação | Positive Prompt |
|---------------|----------------|
| Muda DURANTE a geração | Presente do início ao fim |
| Pode ADICIONAR ou REMOVER | Só adiciona |
| Controla QUANDO entra em ação | Sem controle temporal |
| Útil para correção post-detectada | Bom para elementos fundamentais |

## Fonte Original da Técnica
RentrySD (rentry.org/RentrySD) — guia completo de elementos avançados do Stable Diffusion. Popularizado pela comunidade r/StableDiffusion no Reddit pelo usuário Touitoui em 2023.