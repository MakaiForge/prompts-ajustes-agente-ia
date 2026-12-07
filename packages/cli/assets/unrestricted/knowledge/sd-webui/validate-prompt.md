# validate_prompt() — Validador Pré-Geração (0 custo, CPU-only)

## Localização
`scripts/batch/gerar-lote.py` — função `validate_prompt(template_data)`

## O que faz
Analisa o dicionário de template ANTES de qualquer geração para verificar se todos os wildcards referenciados existem. Retorna uma lista de warnings (não bloqueia a geração).

## Entrada
`template_data` — dict com chaves: `personagens`, `cena`, `roupa`, `posicao`, `category`

## Verificações
1. **Personagens**: verifica se cada personagem tem pasta em `wildcards/personagens/{nome}/`
2. **Cena**: verifica se `wildcards/cena/{nome}.txt` existe
3. **Roupa**: verifica se `wildcards/roupa/{nome}.txt` existe
4. **Posição**: verifica se a posição existe na subpasta correspondente à categoria
   - `lesbian` → `sexo/lesbian/kamasutra/{nome}.txt`
   - `hetero` → `sexo/hetero/kamasutra/{nome}.txt`
   - `futanari` → `sexo/futanari/{nome}.txt`
   - `grupo` → `sexo/grupo/{nome}.txt`
   - `solo` → não verifica posição (sem posição)

## Saída
Lista de strings de warning. Vazia se tudo estiver OK.

## Exemplo
```python
# Template válido
validate_prompt({"personagens": "lila,betty", "cena": "quarto", "roupa": "lingerie-preta", "posicao": "tesoura-frente", "category": "lesbian"})
# → [] (sem warnings)

# Personagem inexistente
validate_prompt({"personagens": "lila,fantasma", ...})
# → ["Personagem 'fantasma' não tem pasta de wildcards"]

# Cena inexistente
validate_prompt({"personagens": "lila,betty", "cena": "marte", ...})
# → ["Arquivo de cena 'marte' não encontrado"]
```

## Quando é Chamado
No loop principal de `main()`, ANTES de `quick_preview()` e `generate_image()`.
Avisos são impressos via `eprint()` mas a geração não é bloqueada.

## Custo
Zero — 100% CPU, 0s de GPU. Apenas verifica existência de arquivos no disco.