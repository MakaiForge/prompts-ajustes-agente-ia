# MCP gf-tools - tools de dados do GrandFantasia

Adicionadas ao MCP existente `gf-tools` (nenhum MCP novo). Fonte:
`packages/cli/assets/opencode-defaults/skills/gf-server-toolkit/scripts/gf_data.py`,
importado por `gf_mcp.py`. Cópia em uso: `~/.config/makai/skills/gf-server-toolkit/scripts/`.

## Config (portátil, sem caminho fixo no código)

`~/.config/makai/gf-tools.json` (ou env `GF_*`):

```json
{
  "gf_home": "~/.local/share/makai/mcps/grandfantasia",
  "server_data": "<gf_server_src>/Data",
  "container": "GrandFantasia_761_Teste"
}
```

Chaves: `server_data`, `server_db`, `server_scene`, `server_translate`, `panel_home`,
`container`, `pg_host`, `pg_user`, `pg_password`, `client_root`, `updater`,
`lookup_dir`, `traducao_roots` (env: `GF_SERVER_DATA`, `GF_SERVER_DB`, `GF_SERVER_SCENE`,
`GF_SERVER_TRANSLATE`, `GF_PANEL_HOME`, `GF_CONTAINER`, `GF_PG_HOST`, `GF_PG_USER`,
`GF_PG_PASSWORD`, `GF_CLIENT_ROOT`, `GF_UPDATER`, `GF_LOOKUP_DIR`, `GF_TRADUCAO_ROOTS`).

- `client_root`: raiz local do cliente (contém `data/db` e `data/Translate`); com ela a leitura
  é local e a escrita do cliente grava direto no arquivo (com backup). Sem ela, só leitura via updater.
- `updater`: base HTTP do gf-updater; sem ela a ordem é `http://gf-updater:8765` →
  `http://192.168.5.6:8765` → `http://127.0.0.1:8765` (a primeira que responder `/api/version`).
- `lookup_dir` / `traducao_roots`: pastas com `lookup*.ini` da tradução (separadas por `:`).

## Tools de leitura

| Tool | O que faz |
|---|---|
| `gf_char` | Personagem/conta (por nome ou login): nível, gold, posição, AP/bônus da conta. |
| `gf_inventory` | Inventário, equipamento, bolsa e correio pendente, com nome PT. |
| `gf_item` | Item por ID ou nome: nome do servidor + nome PT (`T_Item`). |
| `gf_npc` | NPC: modelo, nome, loja (`Service 3580`), spawns nas cenas, nome no `T_Npc`. |
| `gf_store` | Loja do `S_Store` (itens/preços/donos NPC) ou lista de todas as lojas. |
| `gf_scene` | Cena `SXXX`: dimensões, NPCs spawnados, seções ou uma seção específica. |
| `gf_collection` | Arquivo de coleção da conta (tabela `collection`) com nome PT e/ou catálogo do `S_Collection` (`dest`, `item`, `name`). |
| `gf_lookup` | Consulta o `lookup*.ini` da tradução da Makai.dll: texto do jogo (chave Big5) → PT. |

## Tools de escrita (dry_run por padrão + confirm)

Toda escrita começa em `dry_run: true` e devolve `confirm` (token). Para aplicar,
repita com `dry_run: false` e `confirm: <token>`. Token inválido = erro explícito
(parâmetros mudaram desde o dry-run?). Arquivos ganham backup `.bak-<timestamp>`.

| Tool | O que faz |
|---|---|
| `gf_send_item` | Entrega item(ns)/gold pelo correio in-game (`player_mail` + `mailitem`, igual ao painel `give_item.php`), sob advisory lock. |
| `gf_gold` | Define/soma gold do personagem; define AP/bônus da conta. |
| `gf_store_add` | Adiciona itens a uma loja do `S_Store` (cria a loja se não existir). |
| `gf_spawn_npc` | Spawna um NPC existente numa cena (`[npc]`), opcionalmente grava o nome PT no `T_Npc` do servidor e, com `client: true` (+ `base_npc` se o id for novo), sincroniza `T_Npc`/`C_Npc` do cliente. |
| `gf_client_apply` | Publica arquivos do cliente no gf-updater (`POST /api/cliente-file`): grava, sobe `client-version.txt` e reconstrói `catalog.db`. Lê de `GF_CLIENT_ROOT` ou do `content` informado. |

### Coleção no correio

`gf_send_item` também registra itens colecionáveis no arquivo da conta (padrão
`collection: true`; desligue com `collection: false`). Regras iguais às do
`importar_colecao.php` do painel: só item com entrada no `S_Collection.ini`, uma linha
por conta+item (nunca duplica), `account_id` é a conta do personagem (o arquivo é da conta).

## Ferramentas de verificação (reutilizáveis, no toolkit)

Em `packages/cli/assets/opencode-defaults/skills/gf-server-toolkit/scripts/`:

- `gf_mcp_smoke.py`: sobe o `gf_mcp.py` pelo stdio, faz `initialize` + `tools/list` e chama as
  tools de leitura (`gf_char`, `gf_inventory`, `gf_item`, `gf_store`, `gf_scene`,
  `gf_collection`) mostrando `isError` e o início de cada resposta. Saída final `RESULTADO: OK`
  ou o número de falhas (exit code 1). Config: `GF_TOOLS_MCP`, `GF_TOOLS_PYTHON`, `GF_DEST`, `GF_ITEM`.
- `mock_updater.py`: classe `MockUpdater` (context manager) que sobe um gf-updater falso numa
  porta livre e imita `/api/version` e `/api/cliente-file`, guardando `recebidos` (`path`,
  `bytes`). Use com `GF_UPDATER = updater.base` para testar `gf_client_apply` sem publicar no
  cliente real.

A sonda genérica de MCP (qualquer servidor) já existe como
`packages/cli/script/mcp-probe.ts` - não duplicar.

## Regras do ambiente (descobertas na implementação)

- **Idioma**: o servidor grava `.ini` em **chinês Big5** (`AGENTS.md` do painel, 30/09/2026,
  revoga os READMEs antigos que diziam Latin1). Cliente = PT/cp1252. Texto misto
  (S_Item, T_*) é decodificado **linha a linha** (Big5 só quando há trecho CJK contínuo).
- **`.ini.bin` = RC4 `easyfun\0`** do mesmo `.ini`. As escritas regravam o `.bin` quando ele existe.
- **Banco** via `docker exec psql` (o Python do MCP não tem driver Postgres; nada escuta na 5432 do host).
- **Spin-up**: o zone/world só relê `.ini` ao reiniciar - as tools avisam.
- Spawn de cena: 13 campos com vírgula final (o 13º vazio é obrigatório; sem ele o Zone ignora o spawn).

## Bugs encontrados e corrigidos no caminho

- `mail_item` com 44 colunas e 39 valores (e depois 47 vs 47 mas ordem divergente): agora
  `MAIL_ITEM_COLUMNS` é a única fonte da ordem e `mail_item_values()` gera os valores a partir dela.
- `S_Item` inteiro em mojibake: um único byte Big5 inválido derrubava o arquivo todo para cp1252 -
  corrigido com decodificação por linha + heurística CJK.
- `npc_shop` não via o `Service` em registros lógicos multi-linha do `S_Npc`.

## Verificação

- stdio real do MCP instalado: `tools/list` = 18 tools (5 base + 13 de dados); `gf_collection`,
  `gf_lookup` e `gf_client_apply` respondem.
- `gf_collection`: catálogo `7808` → `兔耳蛋殼帽`; arquivo da conta da `lila` (conta 1) vazio.
- `gf_lookup` (lookup do 750): `Kaslow` → `Capitão Kaslow` / `Kaslow Ardente`; `Estou no Barco` → 1 hit.
- `gf_spawn_npc client:true`: numa cópia do cliente em `/tmp/makai/gf-client-test`, criou a linha
  no `T_Npc` e atualizou o `C_Npc` (id 60011 já existia; a linha ganhou modelo/nome).
- `gf_client_apply`: publicou `data/db/C_Npc.ini` e `data/Translate/T_Npc.ini` num
  gf-updater falso local (`127.0.0.1:18765`), com os caminhos relativos e os tamanhos corretos.
- Coleção no correio: `gf_send_item` com `7808 x2` + `7960` no banco real com `ROLLBACK`:
  2 e-mails do `7808`, 1 linha só de arquivo (idempotente), `7960` não colecionável; depois
  `collection` e `player_mail` continuavam vazias.
- Escrita em arquivo: `gf_store_add` e `gf_spawn_npc` numa cópia em `/tmp/makai/gf-test`
  (backup + `.bin` sincronizado).

## Pendências

- `gf_spawn_npc client:true` sem `base_npc` e com id novo no `C_Npc` não grava o `C_Npc`
  (recusa em vez de corromper); informe um `base_npc` existente.
- `gf_client_apply` contra o gf-updater real: publicado `data/Translate/T_Npc.ini` com o
  conteúdo IDÊNTICO ao que já estava lá (mesmo sha256) - o updater respondeu 200, o
  `clientVersion` subiu 0.0.3147 → 0.0.3148 e o catálogo foi reconstruído (73181 → 73195
  arquivos). Nenhum conteúdo do cliente foi alterado, só a versão.
- C_Npc com id realmente novo: numa cópia limpa do cliente, `gf_spawn_npc client:true
  base_npc:60001` criou o registro (20 pipes, clone do 60001, ordenado entre 60855 e 60857;
  zero quebras de ordem no arquivo inteiro). Sem `base_npc` válido o C_Npc não é tocado
  (o T_Npc é).
- Token errado no apply é recusado (`ConfirmError`) e `collection:false` não gera INSERT na
  `collection` (verificado com `ROLLBACK` no banco real).
- `gf_lookup` sem `GF_LOOKUP_DIR`/traducao_roots devolve erro explicando o que configurar.
- `player_mail_web_seq` não existe neste servidor; a sequência é `MAX+1` sob o advisory lock.
