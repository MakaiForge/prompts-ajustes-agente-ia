---
name: gf-server-toolkit
description: Operate the GrandFantasia server/data toolkit in Server_Dokers (stores, NPCs, items, PT-BR translation, INI/DB, maps/terrain, alchemy, client assets, Makai DLL, deploy) from the copy installed by the app in ~/.local/share/makaicode/grandfantasia. Use when working on GrandFantasia server data, .ini or DB files, stores/NPCs/fantasias, PT-BR translation, lookup_pt, maps/FSM/NIF, alchemy, item icons/site, Makai, or the 761 server.
license: MIT
compatibility: opencode
metadata:
  author: cas
  version: "1.0.0"
  domain: game-server-tooling
  triggers: GrandFantasia, GF, Server_Dokers, gf-server-toolkit, .ini GF, S_Item, C_Item, lojas, NPCs, fantasias, tradução PT-BR, lookup_pt, mapas, FSM, NIF, terreno, alquimia, itens, Makai, deploy 761
---

# Toolkit GrandFantasia — servidor, dados e tradução

Esta skill treina o agente para usar o conjunto de ferramentas de
`Server_Dokers/documentos`. O toolkit do **EXE 761** continua na skill
`gf-761-toolkit`; esta cobre dados do servidor, lojas/NPCs, itens, tradução,
mapas, alquimia, site, DLL Makai, deploy e documentação.

## Onde fica

- **Instalado pelo app**: o caminho real fica em
  `~/.config/makaicode/gf-tools.json` (normalmente
  `~/.local/share/makaicode/grandfantasia`; o app pode usar
  `makaicode-tools` ao lado do binário).
  - `tools/` + `docs/` + `FULL-MANIFEST.json` (~5,3 GB no build; extraído no
    primeiro uso a partir do trailer do próprio binário).
- `GF_TOOLS` (padrão): `<instalado>/tools`
- `GF_DOCS` (padrão): `<instalado>/docs`
- O `env` mostra `config`, `instalado`, `instalado_existe` e
  `full_manifest_existe`.
- Python do toolkit: `$GF_TOOLS/patch-venv/bin/python` (keystone, capstone, pefile, Pillow etc.)
- Ghidra: `$GF_TOOLS/_ghidra/ghidra_12.1.2_PUBLIC`
- Wine de teste: `$GF_TOOLS/.wine-test`
- Fonte versionada no fork: `.makaicode/grandfantasia` (45 MB de scripts/docs;
  **não** os dados pesados; serve para consulta e regeneração).
- Manifesto de ferramentas: `references/tools.json` — 884 entradas, 53 principais
- Manifesto completo: `FULL-MANIFEST.json` — SHA-256 de todos os arquivos instalados
- Índice completo: `references/tool-index.md`
- Dispatcher: `scripts/gf-tools.py`
- MCP do produto: `gf-tools`, com 5 tools em Code Mode (veja `references/mcp.md`)

O app **não depende do checkout do fork** para a skill. A extração do toolkit
completo acontece em segundo plano na primeira abertura; `env` mostra
`instalado_existe` e `full_manifest_existe`. Enquanto extrai, `list`/`show`
funcionam, mas `run`/`doc` ainda falham. `GF_TOOLS`/`GF_DOCS` podem sobrescrever
o caminho (útil para apontar para o `Server_Dokers/documentos` externo).

### `GF_HOME` (dados do jogo)

Quem buildou o binário tem o servidor em `$HOME`; os scripts empacotados
trazem esse caminho como **padrão**. Para usar outra instalação, aponte
`GF_HOME` para a raiz que contém `Server_Dokers/`, `Área de Trabalho/` e
`Desktop/`:

```bash
GF_HOME=/home/ana python3 "$GF" run docs/05-traducao/lookup-runtime/consulta_pt.py espada
```

Os scripts expostos pelo MCP (leitura + tradução) foram convertidos no
empacotamento por `script/gf-sanitize.ts`; quando o dado não existe no caminho
padrão eles param com mensagem clara, em vez de traceback. Scripts de análise
pessoal seguem com caminho fixo.

## Regras invioláveis

1. **Leia antes de escrever.** Comece com `show`, `--help` ou o doc da categoria;
   rode primeiro a variante `read`/`--dry-run` quando existir.
2. **Backup antes de alterar.** Use `bake.py`, `--backup`, `--dry-run` ou copie
   o arquivo para `_backups/`. O original nunca é o alvo.
3. **Encoding ISO-8859-1.** Os `.ini`/DB do GF não são UTF-8. Use as ferramentas
   (`colunas_ini.py`, `light_tool.py`, `preencher_src_itens.py`,
   `montar_db_pt_761.py`); não edite com `sed`/editor UTF-8.
   **Collection (C_/S_Collection) é Big5 na leitura**: nome PT só em ASCII sem
   acento, nunca split por byte cru (`|` pode ser 2º byte de ideograma), e troque só
   o trecho exato sem mudar a contagem de tokens. Ver `docs/01-fundamentos/98-*`.
4. **Não misture 750/750v/761.** O `gf761_tool.py` recusa por md5; não force.
   Para o EXE, siga a skill `gf-761-toolkit`.
5. **Escrita exige confirmação.** O dispatcher bloqueia `write`, `build` e
   `network` sem `--allow-write`. Peça confirmação ao usuário e explique o alvo.
6. **Rede é separada.** `rd_publicar.py` e `deploy/*.sh` publicam no servidor;
   confirme host, pasta e rollback antes.
7. **Valide depois.** `verify_gamedata.py`, `gf761_tool.py verify-all`,
   `run-ci.sh`, `audita_servidor.py` ou o teste da categoria.
8. **Bundle completo, não cópia parcial.** Ghidra, CPython 3.14, venv,
   assets e `tools/docs` viajam no trailer do binário (~5,3 GB) e são extraídos
   no primeiro uso. Não edite o diretório instalado; regenere o bundle no build.

## Como descobrir e chamar

```bash
GF=~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py
python3 "$GF" list
python3 "$GF" list lojas-npcs
python3 "$GF" show tools/lojas-npcs/add_fantasia.py
python3 "$GF" run tools/ini-colunas/verify_gamedata.py --gamedir /caminho/db
python3 "$GF" run tools/lojas-npcs/add_fantasia.py --help
python3 "$GF" doc --list
python3 "$GF" doc --grep "lookup_pt"
python3 "$GF" doc docs/05-traducao/178-como-continuar-traducao-pt.md
```

- `list` mostra as 884 entradas; `list <categoria>` filtra.
- `show` mostra caminho, risco, args e docs.
- `run` usa o Python do venv e o `cwd` correto (`GF_TOOLS` ou `GF_DOCS`).
- `doc` lê a documentação em `GF_DOCS` (ou na cópia do fork).
- `env` mostra os caminhos, a extração e o que existe.
- `verify --full` confere SHA-256 de todos os arquivos contra `FULL-MANIFEST.json`.
- O índice completo está em `references/tool-index.md`; use `grep` nele.

## Roteamento por tarefa

| Tarefa | Ferramentas principais | Docs |
|---|---|---|
| EXE, patch sites, hooks, remount | skill `gf-761-toolkit`; `tools/patch-binario/gf761_tool.py` | `tools/README.md`, `tools/MANUAL.md`, `docs/06-patches-ferramentas/101*` |
| Ler/editar `.ini`, DB, colunas | `tools/ini-colunas/colunas_ini.py`, `bake.py`, `verify_gamedata.py` | `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md`, `docs/01-fundamentos/99*` |
| Lojas, NPCs, fantasias, spawns | `tools/lojas-npcs/add_fantasia.py`, `gen_vendedores_custom.py`, `rd_publicar.py` | `docs/06-patches-ferramentas/110*`, `112*`, `128*` |
| Tradução PT-BR / lookup | `tools/traducao/*`, `docs/05-traducao/*`, `lookup-runtime/*` | `docs/05-traducao/167*`, `169*`, `177*`, `178*` |
| Mapas, terreno, FSM, NIF | `tools/terreno/gf_fsm.py`, `gf_nif.py`, `gf_sweep.py`, `editor_api.py`, `camera_console.py` | `docs/06-patches-ferramentas/165*`, `docs/02-referencia/12*` |
| Alquimia | `tools/alquimia/alq_gerar_db.py`, `alq_recarregar_pre_fabrica.py`, `alq_restaurar_fabrica.py` | `docs/06-patches-ferramentas/69*`, `73*`, `74*`, `75*` |
| Análise/importação de assets | `tools/analise/importar_cliente.py`, `compare.py`, `varredura_761.py`, `map_kb.py` | `docs/04-cliente/106*`, `docs/03-servidor/97*` |
| Itens, ícones, site | `tools/itens-site/*` | `docs/06-patches-ferramentas/112*`, `155*`–`159*` |
| DLL Makai e validação | `tools/makai/build.sh`, `tools/validador-makai/run.sh` | `docs/06-patches-ferramentas/101*`, `docs/03-servidor/85*`, `89*` |
| Deploy/instalação | `tools/deploy/*.sh` | `docs/03-servidor/85*`–`89*`, `160*`, `181*` |
| Documentação | `doc --list`, `doc --grep`, `GF_DOCS/00-INDICE.md` | `docs/00-INDICE.md` |

## Fluxo seguro (padrão)

1. **Contexto:** `show <id>` + `doc <doc>` + `--help`; identifique alvo, versão
   (750/761), pasta e backup.
2. **Diagnóstico read-only:** rode a variante de leitura/`--dry-run`; guarde a
   saída.
3. **Plano:** diga o que será alterado, onde, com qual backup e como validar.
4. **Confirmação:** peça autorização explícita para `write`/`build`/`network`.
5. **Execução:** `run --allow-write <id> ...`; uma alteração por vez.
6. **Validação:** `verify_gamedata.py`, `audita_servidor.py`,
   `gf761_tool.py verify-all` ou `run-ci.sh`.
7. **Relatório:** caminhos, comandos, saída e rollback.

Detalhes por categoria em `references/workflows.md`.

## MCP do produto

`scripts/gf_mcp.py` expõe 5 tools (`gf_list`, `gf_show`, `gf_run`, `gf_doc`,
`gf_verify`) sobre o mesmo manifesto. O bootstrap registra `gf-tools` por padrão
e preserva a decisão explícita do usuário de desligá-lo. Descubra o nome e os
parâmetros reais com `search` antes de chamar pelo Code Mode.

O MCP executa somente ferramentas classificadas como `read`. Escrita, build,
rede e risco desconhecido são recusados, mesmo com `allow_write: true` enviado
pelo modelo. Para alterar dados, use o dispatcher CLI depois de confirmar alvo,
backup e autorização com o usuário. Isso não autoriza deploy automático.

O launcher instalado em `tools/gf-mcp.sh` usa o Python portátil do bundle,
com fallback para Python do sistema; `GF_MCP_PYTHON` seleciona um interpretador
explicitamente. As dependências específicas das 884 ferramentas continuam
separadas do servidor MCP, que usa apenas a biblioteca padrão.

## Limites

- A extração do bundle (~5,3 GB) roda em segundo plano no primeiro uso; até
  terminar, `list`/`show` funcionam, mas `run`/`doc` falham com mensagem clara.
- Sem o bundle instalado, só o catálogo funciona; `GF_TOOLS`/`GF_DOCS` podem
  apontar para o `Server_Dokers/documentos` externo.
- `verify --full` lê 5,3 GB e pode levar minutos; `verify` sem `--full` confere
  existência e tamanho.
- GUI (`editor_ini_gf.py`, `tradutor_iso8859.py --gui`, editores de terreno)
  precisa de display; em headless use as variantes CLI.
- Ghidra/validador e `gf761_tool.py` podem levar minutos; não rode no escuro.
- Ferramentas `unknown` no índice não têm risco classificado; leia o `--help`
  e o código antes de executar.
- O toolkit é do servidor 761/750 do usuário; não é genérico para outro jogo.

## Handoff

- EXE/patches/hooks: skill `gf-761-toolkit`.
- Binário/pacote de terceiros: skill `reverse-engineer-anything` + REA.
- Mudança no fork (código/testes/build): skill `software-engineering`.
