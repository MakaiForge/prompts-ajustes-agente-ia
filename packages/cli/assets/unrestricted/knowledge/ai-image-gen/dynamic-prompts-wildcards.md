# Dynamic Prompts — Wildcards e Prompts Modulares

## Objetivo
Documentar a extensão sd-dynamic-prompts e seu sistema de wildcards (`__wildcard__`), que permite criar prompts modulares reutilizáveis usando arquivos `.txt`, `.yaml` e `.json`. Essencial para organizar grandes bibliotecas de personagens, roupas, ações e cenários sem repetir texto.

## Conceitos-chave
- **Wildcard (`__nome__`)**: Token delimitado por `__` que é substituído por um valor aleatório de um arquivo de texto. Ex: `__cabelo__` → sorteia uma linha de `wildcards/cabelo.txt`.
- **WildcardManager**: Sistema que escaneia o diretório `wildcards/`, constrói uma árvore de arquivos, e resolve `__wildcard__` por fnmatch/glob.
- **Wildcard tree**: Mapa nome → coleção construído a partir da estrutura de diretórios.
- **Globbing**: Suporte a `__cores*__`, `__**/bracos__`, `__[0-9]*__` para correspondência fuzzy.
- **Variantes (`{a|b|c}`)**: Sintaxe para sortear entre opções inline sem arquivo separado.
- **Wildcards aninhados**: Um wildcard pode conter `__outro__` dentro do seu valor, resolvido recursivamente.
- **Modo combinatorial vs aleatório**: Gera todas as combinações possíveis (útil para batches) ou sorteia aleatoriamente.
- **Magic Prompt**: Geração de prompts por IA usando modelos como `Gustavosta/MagicPrompt-Stable-Diffusion`.
- **Templates Jinja2**: Suporte a templates avançados com lógica condicional e loops (biblioteca `dynamicprompts`).
- **Variantes com peso**: `{2$$__flavours__}` — seleciona 2 valores distintos do wildcard.

## Como funciona

### Estrutura de diretórios
O diretório padrão de wildcards é:
```
<webui>/extensions/sd-dynamic-prompts/wildcards/
```
Qualquer subdiretório vira uma categoria. Arquivos `.txt`, `.yaml`, `.json` são indexados como wildcards.

Exemplo real:
```
wildcards/
├── personagens/
│   ├── lila.txt
│   └── betty.txt
├── roupas/
│   ├── nua.txt
│   └── lingerie-branca.txt
├── acoes/
│   ├── lesbicas.txt
│   └── por-cima.txt
├── cenas/
│   ├── quarto.txt
│   └── praia.txt
├── estilo/
│   └── base.txt
└── negativo/
    └── default.txt
```

### Formatos de arquivo

**`.txt`** — Uma entrada por linha. Linhas começando com `#` são ignoradas (comentários).
```
# cabelo.txt
black hair, very long hair, waist length hair
blonde hair, long hair, straight hair
red hair, short hair, messy hair
```

**`.yaml`** — Dicionário com chaves como nomes de wildcard e listas como valores.
```yaml
# personagens.yaml
lila:
  - black hair, very long hair, waist length hair, (emerald green eyes:1.3), green eyes, (enormous breasts:1.3), huge breasts, pale skin, shiny skin, red eyeshadow, heavy blush, (pink heart earrings:1.5)
betty:
  - blonde hair, long hair, straight hair, blue eyes, large breasts, big breasts, pale skin, pink eyeshadow, light blush, moon hair ornament
```
Isso cria: `__personagens/lila__` e `__personagens/betty__`.

**`.json`** — Mesma lógica do YAML em formato JSON.
```json
{
  "lila": ["black hair, very long hair, (emerald green eyes:1.3), (enormous breasts:1.3), pale skin, red eyeshadow"],
  "betty": ["blonde hair, long hair, blue eyes, large breasts, pale skin, pink eyeshadow"]
}
```

### Como usar no prompt

No campo Positive do WebUI, escreva:
```
__estilo/base__, __cenas/quarto__, __acoes/lesbicas__, __roupas/nua__, __personagens/lila__
```

O Dynamic Prompts substitui cada `__wildcard__` por uma linha sorteada do arquivo correspondente.

### Combinando com Forge Couple
```
<c:__estilo/base__, __cenas/quarto__, __acoes/lesbicas__>
Region 1 (Lila): 2girls, <c>, 1girl, __personagens/lila__, __roupas/lingerie-branca__
Region 2 (Betty): 2girls, <c>, 1girl, __personagens/betty__, __roupas/nua__
```
Os wildcards são resolvidos PRIMEIRO pelo Dynamic Prompts, e o resultado é passado para o Forge Couple.

### Wildcards aninhados
Um arquivo `.txt` pode referenciar outros wildcards:
```
# personagens/lila.txt
__cabelos/lila__, __olhos/lila__, __seios/lila__, __pele/lila__, __maquiagem/lila__, __acessorios/lila__
```
Isso permite composição hierárquica: um wildcard de personagem = soma de partes menores.

### Variantes com peso
```
__cores__{__forte__|__suave__}
```
```
{2$$__frutas__}  # seleciona 2 frutas distintas
```

### Variantes avançadas

**Range de opções**: `{1-2$$chocolate|vanilla|strawberry}` — seleciona entre 1 e 2 valores.
```
{1-2$$ and $$chocolate|vanilla|strawberry}
```
Pode omitir bounds: `{-2$$...}` = mínimo possível, `{1-$$...}` = máximo possível.

**Separador customizado**: `{2$$ and $$chocolate|vanilla}` → "chocolate and vanilla".

**Peso em variantes**: `{0.5::summer|0.1::autumn|0.3::winter|0.1::spring}` — controla frequência relativa.

**Peso em YAML**: Use string com sintaxe de variante:
```yaml
colors:
  - "2::red|3::blue|1::green"
```

### Variáveis (`${var=value}`)

Permitem armazenar e reutilizar valores no prompt.

**Avaliação imediata** (`!`): o valor é resolvido uma vez e reusado igual.
```
${season=!__season__}
In ${season}, I wear ${season} shirts
```
→ Todas as ocorrências de `${season}` usam o MESMO valor sorteado.

**Avaliação não-imediata** (sem `!`): o valor é re-sorteado a cada uso.
```
${season=__season__}
In ${season}, I wear ${season} shirts
```
→ Cada `${season}` pode sortear um valor diferente.

### Templates parametrizados

Wildcards podem receber parâmetros: `__template(param=valor)__`.

Crie `season_clothes.txt`:
```
In ${season}, I wear ${season} shirts and ${season} trousers
```

Use no prompt:
```
__season_clothes(season=winter)__
```

**Valores default**: `${season:summer}` — usa "summer" se a variável não for definida.

### Samplers

Controlam COMO os valores são selecionados. Prefixo `~` para aleatório, `@` para cíclico.

| Prefixo | Comportamento | Uso |
|---------|--------------|-----|
| (nenhum) | Default (configurável) | `{red\|green\|blue}` |
| `~` | Aleatório | `{~red\|green\|blue}`, `__~cores__` |
| `@` | Cíclico (repete padrão) | `{@red\|green\|blue}`, `__@cores__` |

**Combinatorial**: gera TODAS as combinações possíveis (útil para batches).
```
A {red|green|blue} {square|circle}
```
→ 6 prompts: red square, red circle, green square, green circle, blue square, blue circle.

**Cíclico para sincronia**: mantém pares alinhados.
```
{@embedding1|embedding2} and {@embedding3|embedding4}
```
→ embedding1 sempre com embedding3, embedding2 sempre com embedding4.

### Whitespace e comentários

O parser ignora quebras de linha e espaços extras. Comentários `#` são suportados:
```
# Define a estação
${season={summer|autumn|#fall|winter|spring}}

In ${season}, I wear ${season} shirts
```

### Configurações relevantes (Settings > Dynamic Prompts)
| Chave | Função | Default |
|---|---|---|
| `dp_parser_wildcard_wrap` | Delimitador do wildcard | `__` |
| `dp_parser_variant_start` | Início de variante | `{` |
| `dp_parser_variant_end` | Fim de variante | `}` |
| `dp_wildcard_manager_no_dedupe` | Desabilitar dedup | false |
| `dp_wildcard_manager_shuffle` | Embaralhar para variacao | false |
| `dp_wildcard_cache_size` | Tamanho do cache | 1000 |
| `dp_auto_purge_cache` | Limpar cache a cada geracao | false |

### Wildcard custom directory
Se preferir usar um diretório diferente (ex: `promts/wildcards/`), configure em Settings:
```
wildcard_dir = /mnt/.../webui/promts/wildcards/
```

### Exemplo de migração JSON → Wildcards
Se você tem `personagens/lila/cabelo.json`, crie `wildcards/personagens/lila_cabelo.txt`:
```
black hair, very long hair, extremely long hair, waist length hair, straight hair, hair down
```
Ou use YAML para manter estrutura similar ao JSON:
```yaml
# wildcards/personagens/lila.yaml
cabelo:
  - black hair, very long hair, extremely long hair, waist length hair, straight hair, hair down
olhos:
  - (emerald green eyes:1.3), green eyes, detailed eyes, intricate iris
seios:
  - (enormous breasts:1.3), huge breasts, hanging breasts, visible nipples
```
Isso cria `__personagens/lila/cabelo__`, `__personagens/lila/olhos__`, `__personagens/lila/seios__`.

## Ideias reutilizáveis para MakaiCode
- **Asset loading por wildcard tree**: O WildcardManager do Dynamic Prompts (árvore de diretórios → coleções) é uma arquitetura que o AssetLocator do MakaiCode poderia adotar para carregar assets de wallpaper de forma modular.
- **Template system com fallback recursivo**: O fallback `**/{wildcard}` do Dynamic Prompts é útil para qualquer sistema de busca hierárquica — procure primeiro no escopo específico, depois no global.
- **Cache com expurgo automático**: O sistema de cache do WildcardManager (tamanho máximo + purge configurável) é um padrão aplicável a TextureCache e PipelineCache do MakaiCode.

## O que NÃO se aplica
- **NÃO se aplica ao MakaiCode**: Wildcards são exclusivos do ecossistema SD/Forge — não há equivalente no motor C++ MakaiCode.
- **NÃO se aplica**: A sintaxe de variantes `{a|b|c}` é específica do Dynamic Prompts — não funciona em outros contextos.
- **NÃO se aplica**: O modo combinatorial (gerar todas as combinações) é útil para batches de teste, mas não para uso interativo.
