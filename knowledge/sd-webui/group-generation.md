# Group Generation (3+ Personagens)

## O que faz
Gera imagens com 3 ou mais personagens sem usar Forge Couple (que só funciona bem com 2 regiões). Usa prompt único com tags de contagem de grupo.

## Modo como funciona
```
CATEGORIA: "grupo"
personagens: "lila,betty,jessica"  (3 chars)
category: "grupo"
posicao: posição de grupo (ex: "trio-fff", "orgia", "gangbang")
```

## Pipeline de Construção de Prompt (num_chars >= 3)

### 1. Sem Forge Couple
`fc_args = None` — prompt único, sem separação de regiões

### 2. Tag de contagem
```
1girl  → 1 pessoa
2girls → 2 pessoas
3girls → 3 pessoas
4girls → 4 pessoas
```

### 3. Todas as features dos personagens no prompt único
Para cada personagem, lê: cabelo, olhos, boca, seios, bunda, pele, maquiagem, acessorios
Junta tudo em uma lista flat.

### 4. Prompt final (exemplo com 3 chars)
```
masterpiece, best quality, ..., lying on bed, white sheets, ... , scissoring facing each other, ..., 3girls, 1girl, (pure black hair:1.5), ..., 1girl, (blonde hair:1.5), ..., 1girl, (red hair:1.5), ..., nua
```

## Por que sem Forge Couple para 3+?
Forge Couple divide o canvas em regiões horizontais iguais:
- 2 chars → 2 tiras de 512px cada ✅ (boa qualidade)
- 3 chars → 3 tiras de ~341px ❌ (cada tira muito estreita)
- 4+ chars → 4+ tiras ❌ (qualidade degradada drasticamente)

Para 3+, a qualidade é melhor com prompt único + ADetailer para corrigir rostos e mãos.

## Comparação de Qualidade por Método

| Método | 2 pessoas | 3 pessoas | 4+ pessoas |
|--------|-----------|-----------|------------|
| Forge Couple | ✅ Excelente | ⚠️ Aceitável | ❌ Ruim |
| Prompt único + ADetailer | ✅ Bom | ✅ Bom | ⚠️ Aceitável |
| Regional Prompter | ✅ Excelente | ✅ Excelente | ✅ Bom |

## Recomendação da Pesquisa
Para resultados profissionais com 3+ pessoas, usar **Regional Prompter** (extensão do WebUI) em vez de Forge Couple. Não está implementado ainda — apenas prompt único.

## Posições de Grupo (wildcards criados em sexo/grupo/)
| Arquivo | Descrição |
|---------|-----------|
| `trio-fff.txt` | 3 mulheres — lesbian threesome |
| `trio-mff.txt` | 2 mulheres + 1 homem |
| `quarteto-ffff.txt` | 4 mulheres |
| `orgia.txt` | 6+ pessoas, orgia |
| `gangbang.txt` | 1 mulher + vários homens |
| `harem.txt` | 1 homem + várias mulheres |
| `bukakke.txt` | Bukkake, múltiplas ejaculações |

## Categorias no gerar-lote.py
```python
DEFAULT_PERSONAGENS_L = ["lila,betty"]           # lesbian casal
# ... (não há DEFAULT_PERSONAGENS_GRUPO fixo — randomiza)
```

Quando `--category grupo`, o chars_pool retorna `["lila,betty,jessica"]` por padrão.