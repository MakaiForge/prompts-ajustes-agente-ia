# read_wildcard() — Leitor de Conteúdo de Wildcards

## Localização
`scripts/batch/gerar-lote.py` — função `read_wildcard(category, name)`

## O que faz
Lê o CONTEÚDO de um arquivo wildcard `.txt` na estrutura de wildcards do Forge WebUI.
NÃO retorna o nome do arquivo — retorna o texto dentro dele.

## Entradas
| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `category` | str | Subpasta em `wildcards/` (ex: `cena`, `roupa`, `sexo/lesbian/kamasutra`) |
| `name` | str | Nome do arquivo SEM extensão `.txt` (ex: `quarto`, `bikini`, `lotus`) |

## Saída
- Se o arquivo existe: retorna o conteúdo limpo (primeira linha `# comentário` removida)
- Se não existe: retorna o próprio `name` como fallback

## Processamento
1. Abre `WILDCARDS_DIR / category / f"{name}.txt"`
2. Remove primeira linha se começar com `#` (comentário do sistema)
3. Retorna o restante como string multiline limpa

## Exemplo
```python
read_wildcard("cena", "quarto")
# Retorna: "lying on bed, white sheets, dark wooden headboard, bedroom, window light, soft lighting"

read_wildcard("roupa", "lingerie-preta")
# Retorna: "black lace bra, thin straps, black lace thong, black garter belt, black fishnet thighhighs"

read_wildcard("inexistente", "xyz")
# Retorna: "xyz" (fallback — o nome do arquivo)
```

## Por que Existe
Antes desta função, o `build_prompt()` usava o NOME do arquivo (ex: `"jardim"`) como texto do prompt, em vez do CONTEÚDO (ex: `"(garden:1.2), lush garden, flowers blooming"`). Isso gerava prompts sem sentido como `masterpiece, best quality, jardim` em vez de `masterpiece, best quality, (garden:1.2), lush garden...`.

## Notas
- O caminho base dos wildcards é fixo: `/mnt/095b808c-d45c-4a75-841e-c6d58f7ab9f7/ias/IAS/webui/wildcards/`
- Categorias aninhadas (como `sexo/lesbian/kamasutra`) usam `/` como separador de pasta
- Se `name` for string vazia `""` e o arquivo não existir, retorna `""`