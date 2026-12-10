# MCP traducao - `traducao_lookup` (lookup da Makai.dll)

A tool de consulta ao `lookup*.ini` da tradução da Makai.dll foi adicionada ao MCP
`traducao` existente (nenhum MCP novo). Fonte:
`packages/cli/assets/mcps/traducao/traducao-mcp.ts`. Cópia em uso:
`~/.local/share/makai/mcps/traducao/`.

## Por que não usar o manifest

O manifest (`TRADUCAO-MANIFEST.json`, gerado por `packages/cli/script/traducao-manifest.ts`)
não serve para o lookup: os `lookup*.ini` têm dezenas de MB (100MB+ no PT), não estão nas
árvores catalogadas e o `lookup_pt.ini` ativo nem existe em disco - só backups
(`updater/dados/backup-2026-10-01-v0.0.2906/lookup_pt.ini`, `updater/traducao/dados/lookup_pt.ini.bak`).
Caminho fixo é proibido, então a pasta vem de env em runtime.

## Config (portátil)

`GF_LOOKUP_DIR` (ou `MAKAICODE_TRADUCAO_LOOKUP`): uma ou mais pastas separadas por `:`,
cada uma com `lookup*.ini`. Exemplo:

```bash
GF_LOOKUP_DIR="$HOME/.local/share/makai/.../Translate:/mnt/.../dbs estudo/750/dll/estudos/Translate" \
  traducao-mcp
```

## Formato lido

- Linha nativa: `chave|valor|` (a 2ª barra fecha o registro).
- A chave é **Big5 cru**: `0x0A` é gravado como `0x0B` e `0x7C` (`|`) como `0x80`. A tool
  desfaz isso antes de decodificar a chave.
- Chave em Big5, valor em PT cp1252 - a mesma decodificação por campo do resto do MCP.

## Parâmetros

| Parâmetro | Uso |
|---|---|
| `query` (obrigatório) | Texto do jogo (PT da chave), PT do valor ou um trecho. A busca compara o texto **decodificado**. |
| `limit` | Máximo de resultados (padrão 20). |

Retorna `files` (lookups varridos), `scannedBytes`, `total` e `hits`
(`key`, `value`, `keyHex` = chave em hexadecimal já normalizada).

## Verificação

- `Kaslow` → `協助加斯洛皇家軍隊` = `Capitão Kaslow` e `燃燒的加斯洛` = `Kaslow Ardente`
  (lookup do 750, 37,5MB varridos).
- `Estou no Barco` → `幫助孤島老人馬卡斯` = `Estou no Barco!`.

## Honestidade

- `traducao_lookup` foi testada rodando o MCP com `bun` via stdio (tools/list e tools/call);
  um `tsc` avulso fora do projeto só acusa a falta de types de node/bun, não o código.
- Sem `GF_LOOKUP_DIR` a tool devolve erro explicando o que definir (nunca procura caminho fixo).
- A leitura varre o arquivo inteiro a cada chamada (simples e sem cache); para lookups muito
  grandes o custo é o tamanho do arquivo.
