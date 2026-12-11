# MCP do produto — gf-tools

O MCP é uma integração **obrigatória do produto** sobre o mesmo manifesto.
A skill + dispatcher cobre as 884 ferramentas via shell; o MCP permite chamar
`gf_list`, `gf_show`, `gf_run`, `gf_doc` e `gf_verify` como tools nativas do
MakaiCode.

O bootstrap instala o launcher e registra o servidor automaticamente. Configuração
válida ou explicitamente desativada pelo usuário é preservada nos upgrades.

## 1. Tools

| Tool | Entrada | O que faz |
|---|---|---|
| `gf_list` | `category?`, `main?`, `risk?`, `runnable?`, `limit?` | lista/filtra o manifesto |
| `gf_show` | `tool` | caminho, tipo, risco, args e docs |
| `gf_run` | `tool`, `args?`, `allow_write?`, `timeout_seconds?` | executa via dispatcher |
| `gf_doc` | `path?`, `grep?`, `list?`, `max?` | lista, busca ou lê `GF_DOCS` |
| `gf_verify` | `full?`, `max_errors?` | confere o toolkit contra `FULL-MANIFEST.json` |

`gf_run` aceita somente ferramentas classificadas como `read`; `write`, `build`,
`network` e `unknown` são recusados. `allow_write: true` também é recusado: uma
flag gerada pelo modelo não confirma autorização do usuário. Use o dispatcher
CLI para operações autorizadas de alteração, com backup e validação. O
`timeout_seconds` padrão é 300; o processo recebe o mesmo `GF_TOOLS`/`GF_DOCS`
do ambiente. `gf_verify` com `full: true` usa timeout de 1 h (SHA-256 de 5,3 GB).

Retornos: `gf_list` devolve um array de objetos (`id`, `source`, `risk`, ...),
então use `r.map((t) => t.id)`; `gf_show` devolve um objeto; `gf_run` devolve
`{ returncode, stdout, stderr, command }`; `gf_doc` devolve texto/lista;
`gf_verify` devolve `{ ok, checked, errors }`.

## 2. Config

O app gera a entrada V2. Exemplo para o layout padrão, sem override de config:

```json
{
  "mcp": {
    "servers": {
      "gf-tools": {
        "type": "local",
        "command": ["bash", "{env:HOME}/.config/makaicode/tools/gf-mcp.sh"],
        "codemode": true,
        "timeout": { "startup": 30000, "catalog": 30000, "execution": 3700000 }
      }
    }
  }
}
```

O `{env:HOME}` é expandido pelo MakaiCode, como no `rea`. O padrão é o
toolkit instalado; o caminho real fica em
`~/.config/makaicode/gf-tools.json` (normalmente
`~/.local/share/makaicode/grandfantasia`). Se você usa o
`Server_Dokers/documentos` externo, exporte `GF_TOOLS`/`GF_DOCS` antes de abrir
o app (o servidor herda o ambiente).

O launcher prioriza o CPython portátil incluído no bundle completo; aceita
`GF_MCP_PYTHON` e usa Python do sistema como fallback. Se não houver interpretador,
falha com diagnóstico em stderr, sem instalar pacotes silenciosamente.

Reinicie o app depois de atualizar o binário. O servidor fala JSON-RPC por linha
(stdio), sem depender do pacote Python `mcp`.

## 3. Teste manual

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"gf_list","arguments":{"main":true,"limit":3}}}' \
   | bash ~/.config/makaicode/tools/gf-mcp.sh
```

A primeira linha deve trazer `serverInfo`; a segunda, as 5 tools; a terceira,
as 3 principais. O log vai para stderr.

## 4. Exemplos de chamada

No Code Mode, escreva JavaScript dentro de `execute` (não Python; use
`true`/`false` e não `True`/`False`):

```js
const r = await tools["gf-tools"].gf_list({ main: true, limit: 2 })
console.log(r.map((t) => t.id).join("\n"))
```

Os argumentos JSON equivalentes:

```json
{"name":"gf_show","arguments":{"tool":"tools/lojas-npcs/add_fantasia.py"}}
```

```json
{"name":"gf_run","arguments":{"tool":"tools/ini-colunas/verify_gamedata.py","args":["--gamedir","/caminho/db"]}}
```

```json
{"name":"gf_run","arguments":{"tool":"tools/lojas-npcs/add_fantasia.py","args":["--help"],"allow_write":true}}
```

```json
{"name":"gf_doc","arguments":{"grep":"lookup_pt","max":5}}
```

```json
{"name":"gf_verify","arguments":{"full":false}}
```

O exemplo de escrita acima deve retornar `isError: true`; é um teste negativo,
não uma forma de autorizar alterações.

## 5. Quando não usar o MCP

- Tarefas longas (Ghidra, validador, build) — use o shell/dispatcher para ver
  o progresso e controlar timeout.
- GUI (`editor_ini_gf.py`, `tradutor_iso8859.py --gui`, editores de terreno).
- Escrita — peça confirmação no chat e use o dispatcher CLI com o alvo/backup;
  `allow_write` não concede escrita pelo MCP.
- Deploy/rede — prefira o shell com rollback explícito.
- Quando a extração do bundle ainda não terminou — `gf_verify` e `gf_run`
  respondem erro; o `gf-tools.py env` mostra `instalado_existe` e o log.

## 6. Limites

- O MCP expõe 5 tools, não 884; `gf_run` limita execução às classificadas como leitura.
- O manifesto é o mesmo da skill; se você rodar o importador, o MCP já vê a
  atualização (não precisa reiniciar, mas o app pode manter o processo).
- O servidor não altera o config, não instala nada e não usa rede própria.
- `gf_verify` sem `full` confere existência/tamanho; `full` confere SHA-256.
- O `gf_run` captura stdout/stderr; ferramentas interativas podem travar até
  o timeout.
- O MCP não substitui a leitura de `references/safety.md`.
