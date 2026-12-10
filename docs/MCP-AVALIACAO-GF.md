# MCPs avaliados um a um + GrandFantasia

Data: 2026-12-07. Ambiente de pesquisa autorizado, maquina controlada pelo operador.

## Resultado por MCP

Handshake real (initialize + tools/list) em cada servidor do catalogo do fork:

| MCP | tools | estado | notas |
|---|---:|---|---|
| aleph | 6 | OK | recriado do zero (ver MCP-SISTEMA.md) |
| computer | 12 | OK | |
| electron-tools | 6 | OK | |
| forge-tools | 8 | OK | |
| fork-tools | 5 | OK (catalogo vazio) | FORK-MANIFEST sem entradas |
| gdb | 98 | OK | apos criar o venv do mcp-python |
| gf-tools | 5 | OK | gf_verify e gf_run corrigidos |
| ghidra | 30 | OK | apos venv; dados exigem Ghidra em 127.0.0.1:18080 |
| gsd | 4 | OK | whitelist/dry-run conferidos |
| hex | 5 | OK | |
| linux | 23 | OK | namespace saiu do catalogo no meio da sessao |
| makai-forger-download | 6 | OK | |
| makai-forger-proton | 8 | OK | |
| makai-forger-system | 4 | OK | |
| makaicode-tools | 4 | OK | |
| rea | 240 | OK | doctor healthy; analise profunda precisa de provider |
| system-tools | 6 | OK | |
| traducao | 6 | OK | catalogo gerado (332 entradas) |
| web-tools | 8 | OK | |
| wine-tools | 8 | OK | |

## 1. gf-tools (GrandFantasia)

Fonte: `packages/cli/assets/opencode-defaults/skills/gf-server-toolkit/scripts/gf_mcp.py`
e `gf-tools.py`; dados em `~/.local/share/makai/mcps/grandfantasia` (884 ferramentas, 657 docs).

- `gf_list`, `gf_show`, `gf_doc`: OK.
- `gf_verify`: **quebrado -> corrigido**. Procurava o toolkit em
  `$MAKAICODE_TOOLS_DIR/.local/share/makaicode/grandfantasia` (layout antigo). O proprio codigo
  ja aceita override: `~/.config/makai/gf-tools.json` com `{"gf_home": "<toolkit>"}`.
  Depois: `ok=true`, `errors=[]`.
- `gf_run`: **quebrado -> corrigido**. O `build_env` nao incluia a raiz de `tools/` no
  `PYTHONPATH`; scripts de analise importam `gf761_tool` (raiz) e `gf_patch_engine`
  (`patch-binario/`). Correcao em `gf-tools.py` (fonte + copia instalada):
  `PYTHONPATH = raiz + subpastas com .py`. Prova: `compare.py` saiu do erro de import
  (linha 24) para erro de argumento (linha 195).

## 2. traducao

6 tools respondem, mas o catalogo embarcado estava **vazio** (`entries: []`): o
`TRADUCAO-MANIFEST.json` apontava para `/mnt/8814f9b8-.../makai_CODER/...` (disco que nao
existe mais) e nao havia gerador de manifesto no repo.

Dados reais encontrados: `GF/data/Translate` (arvore `pt/`: 290 `.ini` + 42 `.md`, 74 MB,
15 dominios) e os docs em `Server_Dokers/documentos/docs/05-traducao`.

Feito:
- Gerador `packages/cli/script/traducao-manifest.ts` (bun), sem dependencias.
- Manifesto gerado para `GF/data/Translate`: 332 entradas (290 `data`, 42 `doc`), copiado
  para o catalogo instalado.
- Config: `MAKAICODE_TRADUACAO_PROJECT = {env:HOME}/Área de trabalho/GF/data/Translate`
  (simbolico).

Verificado: `traducao_stats` -> `root=live`, 462.845 entradas, 885 vazias, 0 duplicadas;
`traducao_search "Siwa"` acha 3 linhas (chaves Big5 como mojibake, valores PT legiveis - o
comportamento documentado pela propria tool).

Cuidado: a variavel e `MAKAICODE_TRADUCAO_PROJECT` (com C), nao `MAKAICODE_TRADUACAO_PROJECT` -
o nome errado e aceito silenciosamente e o MCP fica na raiz embarcada.

## 3. fork-tools

5 tools respondem; `FORK-MANIFEST.json` tem `entries: []` e `root` apontando para
`/mnt/8814f9b8-.../makai_CODER/runtime/appdata/tools/...` (inexistente). O catalogo so pode ser
regenerado a partir do fork original, que nao esta em nenhum disco montado. Fontes de patterns
ImHex, plugins Claude e `ollama-coder` tambem nao existem nesta maquina.

## 4. rea

- 240 tools, 6 prompts, `rea doctor` healthy (rea 6.8.0, digest do catalogo confere).
- `open_binary` e `detect_format_magic` funcionam: `GrandFantasia.exe` = PE 32-bit x86,
  sha256 `b6a7cb9a...f8fe60`.
- A analise profunda (`binary_overview`, decompilacao...) exige um **provider**: Ghidra, Hopper,
  IDA ou Kuna. Nenhum estava configurado; nao havia JDK no disco.
- Instalado `jdk21-openjdk` (21.0.13.1); Ghidra 12.1.2 do toolkit GF reaproveitado via
  `GHIDRA_INSTALL_DIR` + `JAVA_HOME` em teste.
- A primeira importacao+analise do PE estourou o deadline padrao de 330 s
  (`REA_GHIDRA_STARTUP_TIMEOUT_MS` / `update_analysis_settings ghidra.startup_timeout_ms`
  aumentam). Nao e falta de componente: e custo de analise.

## 5. mcp-python (gdb, ghidra, linux)

Os tres MCPs respondiam initialize mas nao listavam tools: o venv CPython 3.10 portatil do
`mcp-python` nao existia. `python3.10` (3.10.22) e `uv` existem na maquina, so nao estavam no
PATH do shell. Rodando `mcp-python-setup.sh` com eles no PATH, o venv foi criado em
`~/.local/share/makai/mcps/mcp-python/venv` e os tres passaram a listar tools (gdb 98, ghidra 30,
linux 23).

## 6. wine-tools

OK de verdade: wine 11.23 (staging), `umu-run` e `winetricks` detectados;
`umu_compat_lookup` achou Cyberpunk 2077 = `umu-1091500`. `protontricks` ausente.

## 7. GrandFantasia (pasta GF)

`/home/cas/Área de trabalho/GF` (17 GB):
- `GrandFantasia.exe`: PE32 GUI x86, 10 MB, de 2023-03-15, ImageBase 0x400000, 5 secoes.
- `makai.dll`: 281 KB, a DLL de traducao - hooks em `CString::assign`, hashmap de lookup,
  logs `[BRIDGE]`; carrega idioma de `locate.ini` e le `*.ini`.
- `data/Translate/pt`: a arvore de traducao PT (ver secao 2); `data/db`: bases do cliente
  (`C_*.ini`...); 915 `.ini` no total.
- `connect.ini` / `connects.ini`: servidor local `192.168.5.9:6543`.
- Launcher Linux com prefixo Proton (`gf-launcher-linux-v0.0.89`).

## 8. Erros observados ("por que a ferramenta para")

- **Namespace some do catalogo no meio da sessao**: o servidor `linux` estava ativo e de
  repente saiu do catalogo (mudanca de config do operador). Chamadas seguintes falhariam sem
  retorno. Nao e bug do MCP: e o catalogo da sessao mudando.
- **Timeout de comando longo**: o shell move o comando para background e o resultado chega
  depois como `background-result` - a sessao "para" de responder ate o evento chegar.
- **Ghidra provider_timeout**: deadline de 330 s no primeiro import do PE grande.
- **Stdout vazio em vez de tools**: servidor que processa initialize mas nao responde a
  tools/list quando o stdin fecha. Sonda correta: manter o stdin aberto e ler com select.
- **BrokenPipeError**: servidor sai cedo (env errado) e o cliente continua escrevendo.
- **`rea doctor` com path errado**: sem `MAKAICODE_REA_ROOT` o wrapper aponta para
  `~/.local/share/opt/rea-mcp`; o env vem do config.
- **Nome de tool errado** (`get_system_info`, `list_functions`): o erro `invalid_request`
  devolve o contrato e o nome correto (`get_system_information`, `list_procedures`).
- **Manifestos apontando para discos antigos** (traducao, fork-tools): quebra silenciosa quando o
  disco muda de mount point - o catalogo responde, mas vazio.

## 9. Sonda generica (resiliencia)

Criado `packages/cli/script/mcp-probe.ts`: le o catalogo do config, expande `{env:...}`, faz
handshake em cada servidor mantendo o stdin aberto, isola falhas (um servidor quebrado nao
derruba os outros) e sempre imprime um relatorio por servidor (OK / TIMEOUT / SAIU / FALHA /
SEM-COMANDO + ultima linha de stderr). Funciona para qualquer comando MCP, sem hardcode de
servidor.

Uso:
`@
bun packages/cli/script/mcp-probe.ts
bun packages/cli/script/mcp-probe.ts --only gf-tools --call gf_list
bun packages/cli/script/mcp-probe.ts --json --timeout 60000
`@

## 10. Arquivos alterados nesta fase

- `packages/cli/assets/opencode-defaults/skills/gf-server-toolkit/scripts/gf-tools.json...` nao:
  novo `~/.config/makai/gf-tools.json`.
- `gf-tools.py` (fonte + copia instalada): PYTHONPATH do toolkit.
- `packages/cli/script/traducao-manifest.ts` (novo) e `packages/cli/script/mcp-probe.ts` (novo).
- `~/.local/share/makai/mcps/traducao/TRADUCAO-MANIFEST.json` (gerado).
- `.opencode/opencode.jsonc`: `MAKAICODE_TRADUACAO_PROJECT`.
- Venv do `mcp-python` criado; `jdk21-openjdk` instalado.

## rea + Ghidra no GrandFantasia.exe (notas de campo)

- `open_binary` responde rápido (≈0,6 s) e devolve `format pe`, `architecture x86`,
  `sha256 b6a7cb9ac2281194fb8428add2f64bf8b1566ec5ed70f28c9e92e585d1f8fe60`.
- O primeiro `list_procedures`/`list_strings` na sessão dispara o import + auto-análise
  headless do Ghidra 12.1.2: levou **901 s** para a lista de procedures (10 MB, x86).
  Use `REA_GHIDRA_STARTUP_TIMEOUT_MS=1500000` e janelas de leitura ≥ 1800 s.
- Ao subir o servidor rea manualmente (fora do app), `GHIDRA_INSTALL_DIR` **não** vem do
  config: aponte para `.../grandfantasia/tools/_ghidra/ghidra_12.1.2_PUBLIC` ou as tools
  falham com `provider_unavailable` / `not_configured` (candidatos: ghidra, hopper, ida, kuna).
- Schema real (tools/list): `list_procedures` aceita `document` e `detail`
  (`complete|summary`) - **não** aceita `limit`; `list_strings` aceita `document`,
  `address` e `detail`. `search_procedures`/`search_strings` exigem `pattern`
  (+ `mode literal|regex`, `case_sensitive`).
- Cada processo rea começa sem documento aberto (`list_documents` responde
  `target_unavailable`); é preciso `open_binary` uma vez por sessão.
### Resultado final da análise (rea + Ghidra, 2026-12-07)

- `list_procedures` (detail summary): **54.964** procedures, `coverage: complete-within-view`
  (examined = total, exhausted). Provider: Ghidra 12.1.2.
- `list_strings` (detail summary): **8.414** strings, mesma cobertura completa.
- O programa referencia `GrandFantasia.pdb` (GUID 512e07fa-1639-4a8e-9a13-8795473ce...) -
  há símbolos de depuração embutidos/referenciados no executável.
- A view `summary` devolve contagens + metadados; as linhas completas ficam na evidência
  pai (`parent_evidence_id`). JSONs salvos em `/tmp/makai/rea-gf-procs.json` e
  `/tmp/makai/rea-gf-strings.json`.
- Tempo total por rodada completa (import + 2 listas): ~18 min em background.
## Arvores de idioma no MCP traducao (2026-12-07)

O MCP `traducao` agora indexa, alem de `GF/data/Translate` (categoria `data`), as arvores
de idioma do Server_Dokers em `/mnt/1246adc9-.../dbs estudo` (categoria `lang`):

| Prefixo | Raizes |
|---|---|
| `750/` | `750/Translate/traducao` (288 .ini modulares) |
| `infinity/` | Translate, Trad_PT/EN/ES/FR, Translate_PT/FR (7 arvores, 41 .ini cada) |
| `violate/` | Translate, Translate_EN/ES/FR/PT_1 (5 arvores, 41 .ini cada) |

Manifesto: 1158 entradas (290 data, 780 lang, 84 doc, 2 curated, 2 work). Gerador:
`packages/cli/script/traducao-manifest.ts` (uso: `<manifest-de-saida> <raiz>...`, raiz
`prefixo=:caminho`). As raizes sao gravadas como `{env:HOME}`/`{env:MAKAICODE_DATA_DIR}`
(portaveis) e o MCP expande em runtime.

### Decodificacao .ini

Os .ini do GF misturam chave chinesa (Big5/cp950) e valor PT (cp1252) na mesma linha.
O MCP decodifica campo a campo: ASCII/UTF-8 valido como esta; senao tenta Big5 e usa se a
proporcao CJK for >= 30% com pelo menos 2 ideogramas; senao cp1252. Ex.:
`1秒衝鋒|Ataque do Touro 3||` (antes aparecia mojibake).

### Bugs encontrados e corrigidos

- Raizes do mesmo prefixo se sobrescreviam (so a ultima valia, gerando ids duplicados):
  agora `roots` mapeia prefixo -> lista de raizes e o MCP tenta cada uma ate o arquivo existir.
- `traducao_stats` abortava no primeiro arquivo ausente: agora conta `missing` e segue.
- Duplicatas eram contadas entre arquivos/idiomas: agora sao por arquivo.
- `MAKAICODE_TRADUACAO_PROJECT` (com C, usado no config e nas docs 178) vs
  `MAKAICODE_TRADUCAO_PROJECT` (sem C, lido pelo codigo): o valor era aceito em silencio como
  ausente e tudo caia no bundle. Codigo alinhado ao nome com C. Armadilha: variavel errada nao
  da erro, so e ignorada.