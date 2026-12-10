# Arquivo de fantasias - diagnostico e correcao

O "arquivo" de fantasias/montarias do GrandFantasia e a `collection`. Ele so funciona
quando TODAS as camadas estao certas. Este documento registra o diagnostico real do servidor
761 e do cliente 7.6.1 (2026-12-07) e as tools `gf_collection_audit` / `gf_collection_fix`.

## Camadas que precisam bater

| Camada | Onde | Para que serve |
|---|---|---|
| `S_Collection.ini` | servidor `Data/db` | catalogo do arquivo (id, nome, kind, tipo, sub, ordem, pag) |
| `T_Collection.ini` | servidor `Data/Translate` | nome PT do arquivo |
| `S_Item.ini` / `S_ItemMall.ini` | servidor `Data/db` | o item tem de existir como item do jogo |
| `C_Collection.ini` / `C_Item.ini` | cliente `data/db` | o cliente precisa conhecer a fantasia (via updater) |
| tabela `collection` | PostgreSQL `gf_gs` | o que cada conta tem no arquivo (`account_id`) |
| `catalog.db` | gf-updater | o launcher entrega o `C_Collection.ini` atualizado |
| ZoneServer | processo | aceita/recusa o PutItemToCollection; efeitos via `CCollectionAbilityData` |

## O validador de geometria (decompilado no exe 7.6.1)

Ghidra no `GrandFantasia.exe`: `FUN_00bc5b30` carrega `C_Collection.ini` → `FUN_00bc5270`
(loader generico). Validacao (BaseQuery.h):

```c
uVar9 = total_tokens - 2;          // 2 = header |V.3|9|
if (uVar9 % 9 == 0) { /* OK */ }
else { "Total PerColumn Number Error" -> "OpenFile Error for LoadDB" }  // recusa o arquivo inteiro
```

O tokenizador do C_Collection (`FUN_00bc5940`) le exatamente 9 campos por registro; o 4o campo
(kind) e guardado como booleano `(campo == 1)`.

**Consequencia:** a geometria conta tokens (separadores `|`). Preencher um campo VAZIO com `1`
NAO muda a contagem de tokens → nao quebra a validacao. Por isso a correcao de kind e segura.

## Diagnostico no 761 (gf_collection_audit)

- `S_Collection` 7400 registros, `C_Collection` 7388; `S_Item` 32057, `S_ItemMall` 14527.
- Toda fantasia existe como item em `S_Item ∪ S_ItemMall` (0 fantasias sem item).
- kind vazio: 3170 no S (~42%), 3225 no C.
- `T_Collection`: 770 fantasias sem nome.
- `catalog.db` do updater tem o `C_Collection.ini` (sha256 bate com o arquivo real).
- O ZoneServer recusa o PUT de forma SILENCIOSA quando `kind` esta vazio.

## Correcao (gf_collection_fix)

- `target`: `S` (servidor) ou `C` (cliente).
- `only_grouped` (padrao true): so preenche quando o mesmo grupo `(tipo,sub,pag)` ja tem outro
  `kind=1` (a pagina do album ja funciona; o item estava vazio por deformacao de fabrica).
- Escrita com `dry_run` + `confirm` (token), backup `.bak-<timestamp>`, regrava `.ini.bin`.
- Aplicado no S do 761 (2026-12-07 22:45): 155 preenchidos (kind=1 4046→4201), tokens
  71656→71656 (geometria inalterada), backup `S_Collection.ini.bak-20261207-224507`.
  O servidor so rele ao reiniciar zone/world (pendente de teste em jogo).

## Registro de itens na conta (fase 2)

O arquivo por conta e a tabela `collection` (por `account_id`). Para registrar um item que o
jogador ja tem: `INSERT INTO collection (id, item_id, durability, account_id, create_time)`
copiando id/durability/create_time do item em `inventory` (view, por `player_id`), com
`DISTINCT ON (item_id)` (o arquivo nunca tem o mesmo item duas vezes) e
`pg_advisory_xact_lock(774911)`. So registre itens que existem no `S_Collection` (kind=1);
item sem entrada no S_Collection nao vira fantasia.

- lila (conta 1): registrados 43667, 43671, 43699, 54226, 54227 → arquivo 20 → 25.
- C_Collection publicado no updater (clientVersion 0.0.3149).
- O efeito da fantasia NAO vem do C_Collection (loader so guarda id/nome/kind); vem do item.

## Aberto

- 3015 kind vazio restantes no S (fora de grupo com kind=1): decidir.
- Publicar o C corrigido pelo updater (`gf_client_apply`) depois de validar o S em jogo.
- Efeitos das fantasias (`CCollectionAbilityData`/`T_Collection.ini`).

Detalhe completo: `Server_Dokers/documentos/docs/06-patches-ferramentas/182-colecao-validador-geometria-e-fix-kind-20261207.md`.
