# Fluxos de trabalho — GrandFantasia

Todos os comandos assumem:

```bash
GF=~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py
```

`GF_TOOLS` e `GF_DOCS` apontam para o toolkit instalado em
`~/.local/share/makaicode/grandfantasia` (o externo é fallback). Use
`python3 "$GF" env`
para conferir. Comece sempre por `show`, `--help`, `doc` e pela variante
read-only.

## 0. Regra geral

1. `show <id>` e `doc <documento>`.
2. `run <id> --help` (não altera nada).
3. Rode o diagnóstico/`--dry-run`.
4. Faça backup (`bake.py`, `--backup` ou cópia para `_backups/`).
5. Peça confirmação e só então `run --allow-write <id> ...`.
6. Valide com `verify_gamedata.py`, `audita_servidor.py`, `gf761_tool.py
   verify-all` ou `run-ci.sh`.
7. Relate alvo, backup, comando, saída e rollback.

## 1. Ler/editar `.ini` e DB

```bash
python3 "$GF" show tools/ini-colunas/colunas_ini.py
python3 "$GF" run tools/ini-colunas/colunas_ini.py --help
python3 "$GF" run tools/ini-colunas/colunas_ini.py /caminho/S_Item.ini --lang
python3 "$GF" run tools/ini-colunas/verify_gamedata.py --gamedir /caminho/db
```

- `colunas_ini.py` é o editor/inspecionador; use `--fix` só depois de ler o
  diff e com backup; `--no-backup` é proibido sem autorização explícita.
- `bake.py` faz backup/mount do `.ini` do servidor; leia o `--help` e o
  `docs/01-fundamentos/99-edicao-encoding-iso8859.md`.
- `verify_gamedata.py` valida o `GameDataFileList.txt`; é read-only.
- Encoding é ISO-8859-1. Não use editor UTF-8/sed no arquivo real.
- Docs: `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md`,
  `docs/01-fundamentos/99-edicao-encoding-iso8859.md`,
  `docs/06-patches-ferramentas/99*`.

## 2. Lojas, NPCs, fantasias e spawns

```bash
python3 "$GF" show tools/lojas-npcs/add_fantasia.py
python3 "$GF" run tools/lojas-npcs/add_fantasia.py --help
python3 "$GF" run tools/lojas-npcs/gen_vendedores_custom.py --help
```

- `add_fantasia.py` adiciona/edita fantasia de loja/NPC; aceita `--cliente`,
  `--servidor`, `--item`, `--suit`, `--de`, `--para`, `--modelo`, `--id`,
  `--icon`, `--nome`, `--arquivo`. Leia o guia antes de escolher os IDs.
- `gen_vendedores_custom.py` gera vendedores a partir de receita JSON; a
  receita e o backup precisam estar claros.
- `rd_publicar.py` publica no servidor remoto (`network`): confirme host,
  pasta, arquivos e rollback; nunca rode no escuro.
- Fluxo: backup do DB/`.ini` → receita/IDs → `--help` → aplicar em cópia →
  validar com `verify_gamedata.py` → publicar só com autorização.
- Docs: `docs/06-patches-ferramentas/110-adicionar-fantasias-guia-completo.md`,
  `112-site-mobs-nivel-e-vendedores-personalizados.md`,
  `128-guia-editar-lojas-npcs-spawns.md`.

## 3. Tradução PT-BR e lookup

O manual de retomada é `docs/05-traducao/178-como-continuar-traducao-pt.md`;
leia inteiro antes de mexer. O método está em `167`, o histórico em `169`, o
manifesto em `177`.

```bash
python3 "$GF" run docs/05-traducao/gera_manifesto_completo.py --help
python3 "$GF" run docs/05-traducao/aplica_manifesto.py --help
python3 "$GF" run docs/05-traducao/audita_servidor.py --help
python3 "$GF" run docs/05-traducao/lookup-runtime/fila_pt.py --help
python3 "$GF" run docs/05-traducao/lookup-runtime/aplica_lookup.py --help
python3 "$GF" run docs/05-traducao/lookup-runtime/audita_traducao.py --help
```

- `gera_manifesto_completo.py` gera o JSON do gap/IDs; é `write`.
- `aplica_manifesto.py` grava no `lookup_pt.ini`; use `--conferir-curados`,
  `--corrigir`, `--confiar-em` com critério; faça backup do `lookup_pt.ini`.
- `audita_servidor.py` mede o servidor real (DB/Translate); é read-only.
- `fila_pt.py` monta a fila; `aplica_lookup.py` aplica (`--dry-run`,
  `--backup`); `audita_traducao.py` audita; `consulta_pt.py` consulta.
- Encoding: o cliente/servidor usam CP1252/ISO-8859-1; não salve UTF-8.
- O caminho do cliente/servidor muda; confira os defaults no `--help` e no
  doc 178. O `tools/traducao/montar_db_pt_761.py` monta o DB PT-BR 761.
- Docs: `docs/05-traducao/167*`, `169*`, `177*`, `178*`.

## 4. Mapas, terreno, FSM e NIF

```bash
python3 "$GF" run tools/terreno/gf_fsm.py --help
python3 "$GF" run tools/terreno/gf_nif.py --help
python3 "$GF" run tools/terreno/gf_sweep.py --help
python3 "$GF" run tools/terreno/editor_api.py --help
python3 "$GF" run tools/terreno/camera_console.py --help
```

- `gf_fsm.py` lê/edita FSM (posição, cena, lado); use cópia e backup.
- `gf_nif.py` inspeciona/converte NIF; o `--offsets` ajuda no diagnóstico.
- `gf_sweep.py` varre funções/hooks/estruturas; é read-only.
- `editor_api.py` e `camera_console.py` sobem uma porta local para o editor;
  `editor_api.py` é `write`; confirme o mapa e o backup.
- Docs: `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`,
  `docs/02-referencia/12-mapas-ambientes.md`,
  `docs/04-cliente/114*`.

## 5. Alquimia

```bash
python3 "$GF" run tools/alquimia/alq_gerar_db.py --help
python3 "$GF" run tools/alquimia/alq_recarregar_pre_fabrica.py --help
python3 "$GF" run tools/alquimia/alq_restaurar_fabrica.py --help
```

- `alq_gerar_db.py` gera o DB; `alq_recarregar_pre_fabrica.py` recarrega a
  pré-fábrica; `alq_restaurar_fabrica.py` restaura.
- Faça backup do DB e do estado da fábrica; valide no servidor de teste antes.
- Docs: `docs/06-patches-ferramentas/69-mapeamento-tres-alquimias-fase1-20260822.md`,
  `73-ativacao-alquimia-super-20260928.md`,
  `74-alquimia-magica-34280-patches-20260928.md`,
  `75*`.

## 6. Análise e importação de assets

```bash
python3 "$GF" run tools/analise/importar_cliente.py --help
python3 "$GF" run tools/analise/compare.py --help
python3 "$GF" run tools/analise/varredura_761.py --help
python3 "$GF" run tools/analise/map_kb.py --help
```

- `importar_cliente.py` importa assets do cliente para DB/site; é `write`.
- `compare.py` compara DBs/arquivos; `varredura_761.py` varre dados;
  `map_kb.py` mapeia KB; os três são read-only.
- Docs: `docs/04-cliente/106-extrair-pkg-cliente.md`,
  `docs/03-servidor/97*`, `docs/06-patches-ferramentas/140*`.

## 7. Itens, ícones e site

```bash
python3 "$GF" run tools/itens-site/gerar_diario.py --help
python3 "$GF" run tools/itens-site/mapejar_icons_site.py --help
python3 "$GF" run tools/itens-site/regerar_png_itemicon.py --help
python3 "$GF" run tools/itens-site/gen_calibracao_mapas.py --help
```

- `gerar_diario.py --aplicar` escreve o HTML; `mapejar_icons_site.py` mapeia
  ícones; `regerar_png_itemicon.py --apply` regera PNGs; `gen_calibracao_mapas`
  gera calibração.
- Faça backup do site/assets e confira os IDs antes de `--apply`.
- Docs: `docs/06-patches-ferramentas/112*`, `155*`–`159*`.

## 8. DLL Makai, EXE e validação

```bash
python3 "$GF" run tools/makai/build.sh --help
python3 "$GF" run tools/validador-makai/run.sh
python3 "$GF" run tools/run-ci.sh --help
```

- Para o EXE, use primeiro a skill `gf-761-toolkit`: `gf761_tool.py sites`,
  `remount`, `verify-all`, `decompile`, `rename`.
- `makai/build.sh` compila a DLL; `validador-makai/run.sh` importa o EXE no
  Ghidra headless (pode levar ~15 min) e valida hooks.
- `run-ci.sh` roda a CI local; leia `--only`/`--skip-compare`.
- Docs: `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md`,
  `docs/06-patches-ferramentas/101*`, `docs/03-servidor/85*`, `89*`.

## 9. Deploy/instalação

```bash
python3 "$GF" run tools/deploy/instalar-761.sh --so-verificar
python3 "$GF" run tools/deploy/noite-761.sh --help
```

- `instalar-761.sh` instala a cadeia de render; `noite-761.sh` ajusta o proxy
  D3D9/`gf_fog.ini`; ambos são `network`/`write`.
- Confirme a pasta do jogo, o perfil de render e o rollback. O launcher pode
  sobrescrever `d3d9.dll`/`gf_fog.*`; o doc avisa.
- Docs: `docs/03-servidor/85*`–`89*`, `160*`, `181*`.

## 10. Documentação

```bash
python3 "$GF" doc --list | head
python3 "$GF" doc --grep "lookup_pt"
python3 "$GF" doc docs/05-traducao/178-como-continuar-traducao-pt.md
```

- `docs/00-INDICE.md` é o índice geral (71 KB).
- O runtime lê o `docs/` instalado; a cópia versionada fica em
  `.makaicode/grandfantasia/docs` e serve para consulta/diff.
- Se o documento não existir, confira `GF_DOCS` com `python3 "$GF" env`.

## 11. Descobrir uma ferramenta nova

```bash
python3 "$GF" list
python3 "$GF" list tools/lojas-npcs
python3 "$GF" list --risk read --runnable
python3 "$GF" list --main
python3 "$GF" categories
grep -n "palavra" ~/.config/makaicode/skills/gf-server-toolkit/references/tool-index.md
```

O manifesto tem 884 entradas; 53 principais; 276 executáveis diretos; 5 GUI.
Ferramentas `unknown` exigem leitura do `--help`/código antes de rodar.
