# Wildcard System — Estrutura e Uso

## O que são Wildcards
Wildcards são arquivos `.txt` em subdiretórios de `webui/wildcards/` que contêm descrições de prompt. Dynamic Prompts e Forge Couple expandem referências `__word__` ou `__palavra__` para o conteúdo destes arquivos.

## Estrutura de Pastas
```
webui/wildcards/
├── estilo.txt                         ← prompt de qualidade universal
├── negativo.txt                       ← prompt negativo universal
├── prompt-pack.json                   ← catálogo mestre JSON
├── acao/                              ← 18 ações (deitada, sentada, cachorrinho, etc.)
├── adetailer/                         ← 4 .txt + 4 .json (config dos tabs)
├── cena/                              ← 35 cenas (quarto, praia, hospital, etc.)
├── personagem/                        ← 8 genéricos (cabelo, olhos, etc.)
├── personagens/                       ← 10 personagens (lila/, betty/, etc.)
│   ├── lila/                          ← 9 arquivos (.txt)
│   ├── betty/                         ← 9 arquivos
│   ├── guto/                          ← 7 arquivos
│   └── ...                            ← 7 outros
├── roupa/                             ← 39 roupas (lingerie, uniformes, fantasias, etc.)
├── sexo/
│   ├── lesbian/                       ← 7 arquivos + 30 kamasutra
│   │   └── kamasutra/                 ← 30 posições
│   ├── hetero/                        ← 5 arquivos + 30 kamasutra
│   │   └── kamasutra/                 ← 30 posições
│   ├── futanari/                      ← 20 posições
│   ├── fetiche/                       ← 24 arquivos (bdsm, watersports, etc.)
│   └── grupo/                         ← 7 posições de grupo (novo)
└── memoria/                           ← logs de geração (2 .md)
```

## Total: ~320 arquivos (era ~207 antes da expansão)

## Formato de Arquivo
Cada arquivo .txt segue o formato:
```
# título descritivo

tag1, tag2, tag3, (peso:1.2), tag4
```

- Linha 1: comentário `#` com nome descritivo
- Linha 2: em branco
- Linha 3+: tags do prompt separadas por vírgula

## Como São Usados em build_prompt()

### 1. read_wildcard() — Leitura Correta
```python
read_wildcard("cena", "quarto")
# → leitura do conteúdo de wildcards/cena/quarto.txt
# → retorna as tags reais (ex: "lying on bed, white sheets...")
# → NÃO retorna "quarto" (o nome do arquivo)
```

### 2. load_wildcards() — Listagem (para seleção aleatória)
```python
load_wildcards("cena")
# → retorna lista de stems (nomes sem .txt) das categorias
# → ex: ["academia", "banheiro", "beco", ..., "vestiario"]
```

### 3. Uso em random_template()
Para gerar aleatoriamente:
```python
cena = random.choice(cenas)   # ← nome do arquivo (stem)
```

### 4. Uso em build_prompt()
Para construir o prompt:
```python
cena_text = read_wildcard("cena", cena)   # ← conteúdo real do arquivo
```

## Erro que foi Corrigido (30/07/2026)
**Antes (bug)**: `common = f"{estilo}, {cena}"` onde `cena` = `"jardim"` (nome do arquivo)  
Resultado: `masterpiece, best quality, jardim` (sem sentido)

**Depois (correcto)**: `common = f"{estilo}, {cena_text}"` onde `cena_text` = conteúdo do jardim.txt  
Resultado: `masterpiece, best quality, (garden:1.2), lush garden, flowers blooming...`

## Novas Categorias Criadas
| Categoria | Anterior | Novo |
|-----------|----------|------|
| `roupa/` | 25 | 39 (+14) |
| `cena/` | 30 | 35 (+5) |
| `sexo/fetiche/` | 20 | 24 (+4: pezinho, footjob, maos, calcinha-buceta) |
| `sexo/grupo/` | 0 (não existia) | 7 (novo) |

## Novos Wildcards Notáveis

### Roupa (roupa/)
| Arquivo | Conteúdo |
|---------|----------|
| `pedreira.txt` | hard hat, construction helmet, orange high visibility vest... |
| `padeira.txt` | baker outfit, white apron, chef hat, flour dusted... |
| `garconete.txt` | waitress uniform, short black dress, white apron... |
| `medica.txt` | white doctor coat, stethoscope, medical scrubs... |
| `escolar.txt` | school uniform, sailor uniform, serafuku... |
| `cozinheira.txt` | chef uniform, chef hat, apron... |
| `aeromoca.txt` | flight attendant uniform, airline stewardess... |
| `bombeira.txt` | firefighter uniform, fire resistant coat... |
| `lingerie-{cor}.txt` | lingerie em diversas cores (vermelha, azul, rosa, roxa, amarela, verde) |

### Cena (cena/)
| Arquivo | Conteúdo |
|---------|----------|
| `hospital.txt` | hospital room, hospital bed, medical equipment... |
| `escritorio.txt` | modern office, desk, computer monitor... |
| `presidio.txt` | prison cell, concrete walls, steel bars... |
| `oficina.txt` | auto repair shop, car lift, mechanic tools... |
| `porao.txt` | dark basement, concrete walls, dim lighting... |

### Grupo (sexo/grupo/)
| Arquivo | Conteúdo |
|---------|----------|
| `trio-fff.txt` | threesome, 3girls, ffm threesome, lesbian threesome... |
| `trio-mff.txt` | threesome, 2girls, 1boy, mmf threesome... |
| `quarteto-ffff.txt` | foursome, 4girls, group sex... |
| `orgia.txt` | orgy, 6+girls, group sex... |
| `gangbang.txt` | gangbang, multiple men one woman... |
| `harem.txt` | harem, one man surrounded by women... |
| `bukakke.txt` | bukkake, covered in cum... |

### Fetiche (sexo/fetiche/) — adições |
| Arquivo | Conteúdo |
|---------|----------|
| `pezinho.txt` | foot fetish, feet, barefoot, foot worship... |
| `footjob.txt` | footjob, feet on penis, sole job... |
| `maos.txt` | hand fetish, hand job, beautiful hands... |
| `calcinha-buceta.txt` | panties pushed inside pussy, panty stuffing... |

## Convenção de Nomenclatura
- Slug em lowercase: `lingerie-preta`, `tesoura-frente`, `69-em-pe`
- Sem espaços, sem acentos, sem caracteres especiais
- Prefixo de categoria no nome quando relevante (ex: `futa-frontal`, `senhorita`)