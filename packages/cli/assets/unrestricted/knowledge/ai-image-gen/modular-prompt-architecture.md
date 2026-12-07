# Arquitetura Modular de Prompts — Sistema de Personagens Reutilizáveis

## Objetivo
Documentar a arquitetura modular de prompts para SD WebUI Forge que separa personagens em traits individuais (cabelo, olhos, seios, pele, roupas) armazenados em JSON, combinados em tempo de geração via Dynamic Prompts + Forge Couple + ADetailer. O objetivo é criar um sistema escalável onde centenas de personagens podem ser montados a partir de partes reutilizáveis.

## Conceitos-chave
- **Separação por traits**: Cada característica do personagem é um arquivo separado (cabelo.json, olhos.json, seios.json, etc.) dentro de uma pasta por personagem.
- **Common Prompt**: Bloco de prompt compartilhado (estilo, cena, ação) que todas as regiões recebem.
- **Regiões por personagem**: Cada personagem ocupa uma região do Forge Couple com seu conjunto completo de traits.
- **Wildcards para personagens**: Traits individuais convertidos em wildcards `.txt`/`.yaml` para uso direto no Dynamic Prompts.
- **Pipeline de geração**: JSON (fonte de dados) → Script gerador → Wildcards (Dynamic Prompts) → Forge Couple (regiões) → ADetailer (refinamento).
- **Sistema em camadas**: Dados estruturados (JSON) → Texto para inferência (wildcards/prompts) → Execução (Forge).
- **Reutilização hierárquica**: Um personagem = combinação de traits + roupa + pose. Personagens diferentes podem compartilhar traits (ex: mesma pele, mesma maquiagem).

## Como funciona

### Estrutura de diretórios (fonte de dados em JSON)
```
promts/
├── estilo.json                    # Estilo base (qualidade, NSFW, mãos)
├── negativo.json                  # Prompt negativo universal
├── personagens/                   # Templates de personagens
│   ├── lila/
│   │   ├── cabelo.json
│   │   ├── olhos.json
│   │   ├── seios.json
│   │   ├── bunda.json
│   │   ├── pele.json
│   │   ├── boca.json
│   │   ├── maquiagem.json
│   │   └── acessorios.json
│   └── betty/
│       └── (mesma estrutura)
├── cena/
│   ├── quarto.json
│   ├── praia.json
│   └── ...
├── acao/
│   ├── lesbicas.json
│   ├── por-cima.json
│   └── ...
├── roupa/
│   ├── nua.json
│   ├── lingerie-branca.json
│   └── ...
└── adetailer/
    ├── rosto.json
    ├── olhos.json
    ├── maos.json
    └── vagina.json
```

### Formato de cada arquivo JSON
```json
{
  "name": "cabelo",
  "text": "black hair, very long hair, extremely long hair, waist length hair, straight hair, hair down"
}
```
O campo `"text"` contém o prompt textually que será combinado com outros. O campo `"name"` é meramente identificador.

### Estrutura de wildcards (para Dynamic Prompts)
Converter os JSONs para wildcards `.yaml`:
```
wildcards/
├── personagens/
│   ├── lila.yaml               # cabelo + olhos + seios + bunda + pele + boca + maquiagem + acessorios
│   └── betty.yaml
├── roupas/
│   ├── nua.yaml
│   └── lingerie-branca.yaml
├── acoes/
│   ├── lesbicas.yaml
│   └── por-cima.yaml
├── cenas/
│   ├── quarto.yaml
│   └── praia.yaml
├── estilo.yaml
└── negativo.yaml
```

Exemplo `wildcards/personagens/lila.yaml`:
```yaml
cabelo:
  - black hair, very long hair, extremely long hair, waist length hair, straight hair, hair down
olhos:
  - (emerald green eyes:1.3), green eyes, detailed eyes, intricate iris, natural eye highlights
seios:
  - (enormous breasts:1.3), huge breasts, hanging breasts, visible nipples
bunda:
  - (huge butt:1.2), thick thighs, wide hips, curvy, large hips, pubic hair
pele:
  - pale skin, shiny skin, oily skin, sweat drops
boca:
  - open mouth, tongue out
maquiagem:
  - red eyeshadow, heavy blush
acessorios:
  - (pink heart earrings:1.5), heart shaped earrings, red nails
```
Isso cria wildcards: `__personagens/lila/cabelo__`, `__personagens/lila/olhos__`, etc.

### Pipeline completo de geração

```
┌─────────────────────────────────────────────────────────┐
│                    FONTE DE DADOS                       │
│  promts/personagens/lila/*.json                         │
│  promts/personagens/betty/*.json                        │
│  promts/roupa/*.json, promts/cena/*.json                │
│  promts/acao/*.json, promts/adetailer/*.json            │
└────────────────────┬────────────────────────────────────┘
                     ↓ (script gerador ou manual)
┌─────────────────────────────────────────────────────────┐
│                    PROMPT FORGE COUPLE                   │
│  {estilo:__estilo__}                                     │
│  {cena:__cenas/quarto__}                                │
│  {acao:__acoes/lesbicas__}                              │
│  Region 1 (Lila): 2girls, {estilo}, {cena}, {acao},     │
│    1girl, __personagens/lila/cabelo__,                  │
│    __personagens/lila/olhos__,                          │
│    __personagens/lila/seios__,                          │
│    __roupas/lingerie-branca__                           │
│  Region 2 (Betty): 2girls, {estilo}, {cena}, {acao},    │
│    1girl, __personagens/betty/cabelo__,                 │
│    __personagens/betty/olhos__,                         │
│    __roupas/nua__                                       │
└────────────────────┬────────────────────────────────────┘
                     ↓ (Dynamic Prompts resolve wildcards)
┌─────────────────────────────────────────────────────────┐
│               PROMPT RESOLVIDO (TEXTO PURO)             │
│  {estilo:masterpiece, best quality, nsfw}               │
│  {cena:lying on bed, white sheets, bedroom}            │
│  Region 1 (Lila): 2girls, ..., 1girl, black hair, ...   │
│  Region 2 (Betty): 2girls, ..., 1girl, blonde hair, ...│
└────────────────────┬────────────────────────────────────┘
                     ↓ (Forge Couple processa regiões)
┌─────────────────────────────────────────────────────────┐
│               IMAGEM BASE GERADA                        │
└────────────────────┬────────────────────────────────────┘
                     ↓ (ADetailer refina rostos/mãos)
┌─────────────────────────────────────────────────────────┐
│            IMAGEM FINAL REFINADA                        │
└─────────────────────────────────────────────────────────┘
```

### Script gerador Python (automatizado)
```python
import json

def montar_prompt(personagem1, roupa1, personagem2, roupa2, cena, acao):
    with open(f"promts/estilo.json") as f:
        estilo = json.load(f)["text"]
    with open(f"promts/cena/{cena}.json") as f:
        cena_texto = json.load(f)["text"]
    with open(f"promts/acao/{acao}.json") as f:
        acao_texto = json.load(f)["text"]
    with open(f"promts/negativo.json") as f:
        negativo = json.load(f)["text"]
    
    def carregar_personagem(nome):
        traits = {}
        for trait in ["cabelo", "olhos", "seios", "bunda", "pele", "boca", "maquiagem", "acessorios"]:
            with open(f"promts/personagens/{nome}/{trait}.json") as f:
                traits[trait] = json.load(f)["text"]
        return traits
    
    p1 = carregar_personagem(personagem1)
    with open(f"promts/roupa/{roupa1}.json") as f:
        r1 = json.load(f)["text"]
    p2 = carregar_personagem(personagem2)
    with open(f"promts/roupa/{roupa2}.json") as f:
        r2 = json.load(f)["text"]
    
    common = f"<c:{estilo}, {cena_texto}, {acao_texto}>"
    
    region1 = f"Region 1 ({personagem1}): 2girls, <c>, 1girl, {', '.join(p1.values())}, {r1}"
    region2 = f"Region 2 ({personagem2}): 2girls, <c>, 1girl, {', '.join(p2.values())}, {r2}"
    
    positive = f"{common}\n{region1}\n{region2}"
    return positive, negativo

# Uso:
# prompt_pos, prompt_neg = montar_prompt("lila", "lingerie-branca", "betty", "nua", "quarto", "lesbicas")
```

### Combinando personagens com roupas
Cada personagem pode ter roupas diferentes na mesma cena:
| Personagem | Roupa | Cena | Ação |
|------------|-------|------|------|
| Lila | lingerie-branca | quarto | lesbicas |
| Betty | nua | quarto | lesbicas |

As roupas são traits independentes dos personagens, permitindo N combinações:
- 2 personagens × 5 roupas × 5 cenas × 16 ações = 800 variações

### ADetailer para múltiplos rostos
Após a geração, o ADetailer refina cada rosto com seu prompt específico usando `[SEP]`:
```
beautiful detailed face, (emerald green eyes:1.3), red eyeshadow, heavy blush, (pink heart earrings:1.5) [SEP] beautiful detailed face, blue eyes, pink eyeshadow, light blush, moon hair ornament
```
O primeiro segmento refina o rosto da Lila, o segundo da Betty.

### Vantagens da arquitetura modular
1. **Reuso total**: Um trait de cabelo pode ser compartilhado entre vários personagens
2. **Escalabilidade**: Adicionar novo personagem = criar 8 arquivos JSON + 1 wildcard YAML
3. **Consistência**: Cada personagem usa sempre os mesmos traits — sem variação acidental
4. **Manutenibilidade**: Mudar um trait (ex: cor dos olhos) = editar 1 arquivo
5. **Combinações**: Roupas, ações e cenas são independentes dos personagens — N variações sem duplicação
6. **Depuração**: Se um personagem sai errado, identifica-se qual trait está causando o problema

## Ideias reutilizáveis para MakaiCode
- **Asset pipeline modular**: A arquitetura JSON (fonte) → Wildcards (runtime) → Execução (Forge) pode inspirar o pipeline do MakaiCode: Project JSON → Asset Compiler → Runtime Renderer.
- **Sistema de composição de efeitos**: Assim como personagens são compostos de traits, efeitos MakaiCode podem ser compostos de passes modulares combináveis (blur + colorize + distort).
- **Configuração por display**: Cada display/monitor pode ter sua própria "região" com configurações de wallpaper independentes — similar às regiões do Forge Couple.

## O que NÃO se aplica
- **NÃO se aplica**: O formato JSON descrito aqui é específico do sistema de prompts IAS — não é um formato padrão do WebUI.
- **NÃO se aplica**: A estrutura modular de personagens não substitui o treinamento de LoRAs — traits em prompt são descrições textuais, não conceitos embutidos no modelo.
- **NÃO se aplica ao MakaiCode**: Toda a arquitetura de prompts modulares é para geração de imagens SD — não há equivalente no motor C++ MakaiCode.
